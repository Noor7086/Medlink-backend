
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  const coverImageUrl = '/uploads/articles/health-cover.png';
  const now = new Date();

  const articles = [
    {
      title: 'Fibermaxxing: What It Is and Why It Matters',
      category: 'Nutrition',
      coverImageUrl,
      contentHtml:
        '<h1>Fibermaxxing: What It Is and Why It Matters</h1><p>Fibermaxxing focuses on increasing daily fiber intake using real, whole foods like fruits, vegetables, whole grains, and legumes.</p>',
      isPublished: true,
      publishedAt: now,
    },
    {
      title: 'Top 10 High-Fiber Fruits for Daily Energy',
      category: 'Nutrition',
      coverImageUrl,
      contentHtml:
        '<h1>Top 10 High-Fiber Fruits</h1><p>Fruits like berries, apples with skin, pears, and kiwi provide fiber along with vitamins and antioxidants.</p>',
      isPublished: true,
      publishedAt: now,
    },
    {
      title: 'How Fiber Supports Healthy Digestion',
      category: 'Digestive Health',
      coverImageUrl,
      contentHtml:
        '<h1>Fiber and Digestion</h1><p>Soluble and insoluble fiber both play roles in supporting regular bowel movements and a healthy gut microbiome.</p>',
      isPublished: true,
      publishedAt: now,
    },
    {
      title: 'Balanced Plates: Building a High-Fiber Meal',
      category: 'Healthy Eating',
      coverImageUrl,
      contentHtml:
        '<h1>Building a High-Fiber Meal</h1><p>Combine whole grains, colorful vegetables, lean protein, and healthy fats to create balanced, fiber-rich meals.</p>',
      isPublished: true,
      publishedAt: now,
    },
    {
      title: 'Fiber and Blood Sugar: Slowing the Spike',
      category: 'Metabolic Health',
      coverImageUrl,
      contentHtml:
        '<h1>Fiber and Blood Sugar</h1><p>Fiber can slow the absorption of glucose, helping keep blood sugar more stable after meals.</p>',
      isPublished: true,
      publishedAt: now,
    },
    {
      title: 'Simple Swaps to Add More Fiber Every Day',
      category: 'Lifestyle',
      coverImageUrl,
      contentHtml:
        '<h1>Simple Fiber Swaps</h1><p>Swap white bread for whole grain, juice for whole fruit, and refined snacks for nuts and seeds to boost fiber.</p>',
      isPublished: true,
      publishedAt: now,
    },
    {
      title: 'Hydration and Fiber: Why Water Matters',
      category: 'Hydration',
      coverImageUrl,
      contentHtml:
        '<h1>Hydration and Fiber</h1><p>Drinking enough water helps fiber do its job and reduces the risk of bloating or constipation.</p>',
      isPublished: true,
      publishedAt: now,
    },
    {
      title: 'Understanding Soluble vs. Insoluble Fiber',
      category: 'Nutrition',
      coverImageUrl,
      contentHtml:
        '<h1>Soluble vs. Insoluble Fiber</h1><p>Soluble fiber forms a gel-like substance in the gut, while insoluble fiber adds bulk to stool and supports regularity.</p>',
      isPublished: true,
      publishedAt: now,
    },
    {
      title: 'High-Fiber Breakfast Ideas to Start Your Day',
      category: 'Breakfast',
      coverImageUrl,
      contentHtml:
        '<h1>High-Fiber Breakfast Ideas</h1><p>Overnight oats, chia pudding, and veggie omelettes are simple ways to start the day with fiber.</p>',
      isPublished: true,
      publishedAt: now,
    },
    {
      title: 'Fibermaxxing Safely: Avoiding Common Mistakes',
      category: 'Nutrition',
      coverImageUrl,
      contentHtml:
        '<h1>Fibermaxxing Safely</h1><p>Increase fiber gradually, drink plenty of water, and listen to your body to avoid discomfort.</p>',
      isPublished: true,
      publishedAt: now,
    },
  ];

  await prisma.healthArticle.createMany({
    data: articles,
    skipDuplicates: true,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

