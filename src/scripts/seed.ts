import { connectDB, disconnectDB } from "../db/mongo.js";
import type { CateringPackage } from "../modules/packages/packages.service.js";

// Demo package data. Manager module banale ei data manager dashboard theke asbe.
const packageSeeds: Omit<CateringPackage, "createdAt" | "updatedAt">[] = [
  {
    name: "Royal Wedding Feast",
    description:
      "A grand multi-course wedding spread with traditional Bengali dishes, live stations and elegant presentation for your special day.",
    category: "Wedding Catering",
    image: "https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1200&q=80",
    pricePerPerson: 850,
    minGuests: 100,
    businessName: "CaterPro Partner Kitchen",
    additionalInfo: "Includes service staff, table setup and dessert counter.",
    visible: true,
    menuItems: [
      { name: "Kacchi Biryani", description: "Aromatic basmati rice with slow-cooked mutton.", category: "Main Course", image: "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=600&q=80" },
      { name: "Chicken Roast", description: "Tender chicken in rich spice gravy.", category: "Main Course" },
      { name: "Borhani", description: "Traditional spiced yogurt drink.", category: "Beverage" },
      { name: "Roshogolla", description: "Soft syrupy cottage-cheese dessert.", category: "Dessert" },
      { name: "Shami Kebab", description: "Pan-fried lentil and beef kebabs.", category: "Appetizer" },
    ],
  },
  {
    name: "Corporate Lunch Buffet",
    description:
      "A professional buffet line designed for meetings, launches and office events. Quick service, neat presentation, balanced menu.",
    category: "Corporate Catering",
    image: "https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=1200&q=80",
    pricePerPerson: 550,
    minGuests: 30,
    businessName: "CaterPro Partner Kitchen",
    additionalInfo: "Ideal for lunch meetings. Vegetarian options available.",
    visible: true,
    menuItems: [
      { name: "Grilled Chicken Platter", description: "Herb-marinated grilled chicken.", category: "Main Course" },
      { name: "Vegetable Pulao", description: "Fragrant rice with seasonal vegetables.", category: "Main Course" },
      { name: "Mixed Salad Bar", description: "Fresh greens with dressings.", category: "Appetizer" },
      { name: "Lemon Iced Tea", description: "Chilled house-made iced tea.", category: "Beverage" },
    ],
  },
  {
    name: "Birthday Party Combo",
    description:
      "A cheerful party package with kid-friendly favourites, snacks corner and a celebration cake table.",
    category: "Birthday Catering",
    image: "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=1200&q=80",
    pricePerPerson: 420,
    minGuests: 25,
    businessName: "CaterPro Partner Kitchen",
    additionalInfo: "Cake table decoration included on request.",
    visible: true,
    menuItems: [
      { name: "Chicken Nuggets", description: "Crispy golden nuggets.", category: "Appetizer" },
      { name: "Mini Burgers", description: "Slider burgers with cheese.", category: "Main Course" },
      { name: "Chocolate Brownie", description: "Warm brownie with chocolate sauce.", category: "Dessert" },
      { name: "Fresh Lime Soda", description: "Refreshing lime cooler.", category: "Beverage" },
    ],
  },
  {
    name: "Garden Outdoor BBQ",
    description:
      "Live grill station under the open sky - smoky kebabs, skewers and grilled vegetables with rustic table styling.",
    category: "Outdoor Catering",
    image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=80",
    pricePerPerson: 700,
    minGuests: 40,
    businessName: "CaterPro Partner Kitchen",
    additionalInfo: "Live BBQ station with chef included.",
    visible: true,
    menuItems: [
      { name: "Beef Seekh Kebab", description: "Char-grilled beef skewers.", category: "Main Course" },
      { name: "Grilled Corn", description: "Butter-grilled sweet corn.", category: "Appetizer" },
      { name: "Smoked Chicken", description: "Slow-smoked chicken quarters.", category: "Main Course" },
      { name: "Mint Lemonade", description: "Cool mint and lemon drink.", category: "Beverage" },
    ],
  },
  {
    name: "Family Gathering Platter",
    description:
      "A warm homely spread for family get-togethers - classic rice, fish, dal and sweets served family-style.",
    category: "Family Event Catering",
    image: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=80",
    pricePerPerson: 380,
    minGuests: 20,
    businessName: "CaterPro Partner Kitchen",
    visible: true,
    menuItems: [
      { name: "Morog Polao", description: "Chicken pilaf with ghee.", category: "Main Course" },
      { name: "Fish Curry", description: "Home-style rui fish curry.", category: "Main Course" },
      { name: "Dal", description: "Slow-cooked lentil soup.", category: "Main Course" },
      { name: "Mishti Doi", description: "Sweet caramelized yogurt.", category: "Dessert" },
    ],
  },
  {
    name: "Premium Cocktail Evening",
    description:
      "An elegant evening menu with canapes, a mocktail bar and premium plating for receptions and engagements.",
    category: "Wedding Catering",
    image: "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1200&q=80",
    pricePerPerson: 1200,
    minGuests: 50,
    businessName: "CaterPro Partner Kitchen",
    additionalInfo: "Mocktail bar and live canape service included.",
    visible: true,
    menuItems: [
      { name: "Thai Chicken Canape", description: "Bite-sized chicken with sweet chili.", category: "Appetizer" },
      { name: "Prawn Skewers", description: "Grilled prawn with garlic butter.", category: "Appetizer" },
      { name: "Virgin Mojito", description: "Mint, lime and soda mocktail.", category: "Beverage" },
      { name: "Cheesecake Bites", description: "Mini baked cheesecakes.", category: "Dessert" },
    ],
  },
  {
    name: "Corporate Evening Snacks",
    description:
      "Light evening snacks for seminars and networking events - tea, coffee, savouries and sweets.",
    category: "Corporate Catering",
    image: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80",
    pricePerPerson: 280,
    minGuests: 20,
    businessName: "CaterPro Partner Kitchen",
    visible: true,
    menuItems: [
      { name: "Vegetable Samosa", description: "Crisp pastry with spiced filling.", category: "Appetizer" },
      { name: "Chicken Sandwich", description: "Club-style sandwich.", category: "Appetizer" },
      { name: "Tea & Coffee", description: "Freshly brewed beverages.", category: "Beverage" },
      { name: "Sweet Platter", description: "Assorted traditional sweets.", category: "Dessert" },
    ],
  },
  {
    name: "Birthday Brunch Deluxe",
    description:
      "A relaxed weekend brunch package with live omelette counter, pancakes, fresh juice and festive desserts.",
    category: "Birthday Catering",
    image: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80",
    pricePerPerson: 480,
    minGuests: 25,
    businessName: "CaterPro Partner Kitchen",
    visible: true,
    menuItems: [
      { name: "Live Omelette Station", description: "Made-to-order omelettes.", category: "Main Course" },
      { name: "Pancake Stack", description: "With honey and berries.", category: "Dessert" },
      { name: "Fresh Juice Bar", description: "Seasonal fruit juices.", category: "Beverage" },
      { name: "Chicken Sausage", description: "Pan-seared sausages.", category: "Main Course" },
    ],
  },
];

async function seed() {
  const db = await connectDB();
  const packages = db.collection("packages");

  const now = new Date();
  let inserted = 0;
  let updated = 0;

  for (const seedItem of packageSeeds) {
    const result = await packages.updateOne(
      { name: seedItem.name },
      {
        $set: { ...seedItem, updatedAt: now },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true }
    );

    if (result.upsertedCount > 0) inserted += 1;
    else updated += 1;
  }

  console.log(`[seed] packages: ${inserted} inserted, ${updated} updated`);

  // Category collection-o vori kori (admin category page e dekhabe)।
  const categories = db.collection("categories");
  const categoryNames = [...new Set(packageSeeds.map((pkg) => pkg.category))];
  let categoryInserted = 0;

  for (const name of categoryNames) {
    const result = await categories.updateOne(
      { name },
      { $setOnInsert: { name, createdAt: now, updatedAt: now } },
      { upsert: true }
    );
    if (result.upsertedCount > 0) categoryInserted += 1;
  }

  console.log(`[seed] categories: ${categoryInserted} inserted (${categoryNames.length} total)`);
  await disconnectDB();
}

seed().catch((error) => {
  console.error("[seed] failed:", error);
  process.exit(1);
});
