import { ObjectId, type WithId } from "mongodb";
import Stripe from "stripe";

import { config } from "../../config.js";
import { getDb } from "../../db/mongo.js";
import { ApiError } from "../../utils/api-error.js";
import type { Booking } from "../bookings/bookings.service.js";

// Stripe secret key shudhu server-e - frontend-e kokhono jabe na.
export const stripe = new Stripe(config.stripe.secretKey);

// Transaction collection-er shape (manager payment view-o eta use kore)।
export type Transaction = {
  bookingId: ObjectId;
  customerId: ObjectId;
  managerId?: ObjectId;
  // Unique reference - Stripe session id-i transactionId।
  transactionId: string;
  stripeSessionId: string;
  paymentIntentId?: string;
  amount: number;
  currency: string;
  method: string;
  status: "pending" | "paid" | "failed" | "refunded";
  createdAt: Date;
};

const bookingsCollection = () => getDb().collection<Booking>("bookings");
const transactions = () => getDb().collection<Transaction>("transactions");

async function findOwnedBooking(
  customerId: string,
  bookingId: string
): Promise<WithId<Booking>> {
  if (!ObjectId.isValid(bookingId)) throw ApiError.badRequest("Invalid booking id");

  const booking = await bookingsCollection().findOne({
    _id: new ObjectId(bookingId),
    customerId: new ObjectId(customerId),
  });

  if (!booking) throw ApiError.notFound("Booking not found");
  return booking;
}

// Amount shudhu backend hisab kore: asol package price per person × guest count।
function calculateAmount(booking: WithId<Booking>): number {
  return booking.packagePricePerPerson * booking.guestCount;
}

// POST /payments/checkout  { bookingId }
export async function createCheckoutSession(customerId: string, bookingId: unknown) {
  if (typeof bookingId !== "string" || bookingId.trim() === "") {
    throw ApiError.badRequest("bookingId is required");
  }

  const booking = await findOwnedBooking(customerId, bookingId);

  // Payment shudhu Completed booking-er jonno।
  if (booking.status !== "completed") {
    throw ApiError.badRequest("Payment is only available after the event is completed");
  }
  if (booking.paymentStatus === "paid") {
    throw ApiError.badRequest("This booking is already paid");
  }

  const amount = calculateAmount(booking);

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: config.stripe.currency,
          unit_amount: Math.round(amount * 100), // Stripe smallest unit (cents)
          product_data: { name: `Catering: ${booking.packageName}` },
        },
      },
    ],
    metadata: {
      bookingId: String(booking._id),
      customerId,
    },
    client_reference_id: String(booking._id),
    // Stripe {CHECKOUT_SESSION_ID} nije replace kore dey।
    // Success hole dedicated success page-e jabe।
    success_url: `${config.clientUrl}/dashboard/customer/payments/success?session_id={CHECKOUT_SESSION_ID}&booking_id=${booking._id}`,
    cancel_url: `${config.clientUrl}/dashboard/customer/bookings/${booking._id}?payment=cancelled`,
  });

  // Shudhu safe info frontend-e pathai - secret kichu na।
  return { url: session.url, sessionId: session.id, amount, currency: config.stripe.currency };
}

// GET /payments/my - logged in customer-er nijer transaction history।
export async function listMyTransactions(
  customerId: string,
  params: { page: number; limit: number }
) {
  const filter = { customerId: new ObjectId(customerId) };

  const total = await transactions().countDocuments(filter);
  const items = await transactions()
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((params.page - 1) * params.limit)
    .limit(params.limit)
    .toArray();

  return {
    items,
    meta: {
      total,
      page: params.page,
      limit: params.limit,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  };
}

// POST /payments/verify  { sessionId }
// Webhook chara: Stripe theke session-ta sendiri ene jachai kori।
export async function verifyCheckoutSession(customerId: string, sessionId: unknown) {
  if (typeof sessionId !== "string" || sessionId.trim() === "") {
    throw ApiError.badRequest("sessionId is required");
  }

  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId);
  } catch {
    throw ApiError.badRequest("Invalid Stripe session");
  }

  const bookingId = session.metadata?.bookingId ?? "";
  const metadataCustomerId = session.metadata?.customerId ?? "";

  // Session-er customer-i jodi logged in customer na hoy।
  if (metadataCustomerId !== customerId) {
    throw ApiError.forbidden("This payment does not belong to you");
  }

  const booking = await findOwnedBooking(customerId, bookingId);

  if (session.payment_status !== "paid") {
    throw ApiError.badRequest("Payment is not completed yet");
  }

  // Frontend ke biswas na kore Stripe-er amount ar backend-er hisab milai।
  const expectedAmount = calculateAmount(booking);
  if (
    session.amount_total !== Math.round(expectedAmount * 100) ||
    session.currency !== config.stripe.currency
  ) {
    throw ApiError.badRequest("Payment amount does not match the booking");
  }

  // Idempotency: agei paid hole notun transaction banai na।
  if (booking.paymentStatus === "paid") {
    const existing = await transactions().findOne({ stripeSessionId: session.id });
    return { bookingId, alreadyPaid: true, transaction: existing };
  }

  if (booking.status !== "completed") {
    throw ApiError.badRequest("Booking is not completed");
  }

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;

  // Conditional update - duibar request ashleo ekbar-i Paid hobe।
  const update = await bookingsCollection().updateOne(
    { _id: booking._id, paymentStatus: { $ne: "paid" } },
    { $set: { paymentStatus: "paid", updatedAt: new Date() } }
  );

  const pkg = await getDb()
    .collection("packages")
    .findOne({ _id: booking.packageId }, { projection: { managerId: 1 } });

  const transaction: Transaction = {
    bookingId: booking._id,
    customerId: new ObjectId(customerId),
    managerId: pkg?.managerId instanceof ObjectId ? pkg.managerId : undefined,
    transactionId: session.id,
    stripeSessionId: session.id,
    paymentIntentId,
    amount: expectedAmount,
    currency: config.stripe.currency,
    method: "stripe",
    status: "paid",
    createdAt: new Date(),
  };

  // Same session id hole notun record hobe na (upsert)।
  await transactions().updateOne(
    { stripeSessionId: session.id },
    { $setOnInsert: transaction },
    { upsert: true }
  );

  const saved = await transactions().findOne({ stripeSessionId: session.id });

  return { bookingId, alreadyPaid: update.modifiedCount === 0, transaction: saved };
}
