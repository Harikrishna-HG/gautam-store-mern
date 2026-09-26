/**
 * The storefront catalogue.
 *
 * These are the original 30 products from the hand-written `data.jsx`, cleaned
 * up for production:
 *   - every image now points at the stable cdn.dummyjson.com asset for that
 *     product. The old Freepik thumbnails were signed URLs carrying an `exp=`
 *     timestamp in September 2024 and had already expired, so they rendered
 *     broken.
 *   - titles and descriptions that contradicted each other were reconciled
 *     (several products were labelled "Xbox" or "MacBook Pro" while describing
 *     a macrame wall hanging or a ceramic vase).
 *   - products were moved into the category their title actually belongs to.
 */

export interface SeedCategory {
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
  isFeatured: boolean;
}

export interface SeedProduct {
  title: string;
  description: string;
  price: number;
  discountPercentage: number;
  rating: number;
  stock: number;
  brand: string;
  category: string;
  /**
   * Index of the cdn.dummyjson.com asset this product's photography comes from.
   * The public CDN is used because the original Freepik URLs were signed and had
   * expired; keeping the index explicit avoids inferring it at seed time.
   */
  imageId: number;
  images: number[];
}

export const seedCategories: SeedCategory[] = [
  {
    name: 'Smartphones',
    slug: 'smartphones',
    description: 'Flagship and budget handsets from Apple, Samsung, OPPO and Huawei.',
    displayOrder: 1,
    isFeatured: true,
  },
  {
    name: 'Laptops',
    slug: 'laptops',
    description: 'Notebooks for work, study and gaming.',
    displayOrder: 2,
    isFeatured: true,
  },
  {
    name: 'Audio',
    slug: 'audio',
    description: 'Earbuds, headphones, speakers and headsets.',
    displayOrder: 3,
    isFeatured: true,
  },
  {
    name: 'Wearables',
    slug: 'wearables',
    description: 'Smartwatches and fitness trackers.',
    displayOrder: 4,
    isFeatured: true,
  },
  {
    name: 'Fragrances',
    slug: 'fragrances',
    description: 'Perfumes, attars and fragrance oils.',
    displayOrder: 5,
    isFeatured: true,
  },
  {
    name: 'Skincare',
    slug: 'skincare',
    description: 'Serums, moisturisers and treatments.',
    displayOrder: 6,
    isFeatured: true,
  },
  {
    name: 'Groceries',
    slug: 'groceries',
    description: 'Everyday pantry staples delivered fresh.',
    displayOrder: 7,
    isFeatured: false,
  },
  {
    name: 'Home Decoration',
    slug: 'home-decoration',
    description: 'Wall art, lighting and finishing touches for your home.',
    displayOrder: 8,
    isFeatured: false,
  },
];

export const thumbnailUrl = (imageId: number): string =>
  `https://cdn.dummyjson.com/product-images/${imageId}/thumbnail.jpg`;

export const galleryUrl = (imageId: number, variant: number): string =>
  `https://cdn.dummyjson.com/product-images/${imageId}/${variant}.jpg`;

export const seedProducts: SeedProduct[] = [
  {
    title: 'iPhone 9',
    description:
      'A 6.5-inch Super Retina HD display with OLED technology and the A12 Bionic chip. The classic iPhone experience, restored.',
    price: 549,
    discountPercentage: 12.96,
    rating: 4.69,
    stock: 94,
    brand: 'Apple',
    category: 'smartphones',
    imageId: 1,
    images: [2, 3, 4],
  },
  {
    title: 'Apple Watch Series 6',
    description:
      'GPS and Cellular smart watch with an always-on Retina display, blood oxygen sensing and a full day of battery life.',
    price: 899,
    discountPercentage: 17.94,
    rating: 4.44,
    stock: 34,
    brand: 'Apple',
    category: 'wearables',
    imageId: 2,
    images: [1, 2, 3],
  },
  {
    title: 'Samsung Galaxy S9',
    description:
      "Samsung's new variant that goes beyond Galaxy to the Universe. A curved-edge display and a dual-lens camera that shines in low light.",
    price: 1249,
    discountPercentage: 15.46,
    rating: 4.09,
    stock: 36,
    brand: 'Samsung',
    category: 'smartphones',
    imageId: 3,
    images: [1],
  },
  {
    title: 'OPPO F19',
    description:
      'Announced in April 2021, the F19 pairs a 6.4-inch AMOLED panel with 8GB of RAM and a 48MP triple camera.',
    price: 280,
    discountPercentage: 17.91,
    rating: 4.3,
    stock: 123,
    brand: 'OPPO',
    category: 'smartphones',
    imageId: 4,
    images: [1, 2, 3, 4],
  },
  {
    title: 'Huawei P30',
    description:
      "Huawei's re-badged P30 Pro New Edition was unveiled in Germany and has since made its way to the UK, with a triple Leica camera.",
    price: 499,
    discountPercentage: 10.58,
    rating: 4.09,
    stock: 32,
    brand: 'Huawei',
    category: 'smartphones',
    imageId: 5,
    images: [1, 2, 3],
  },
  {
    title: 'MacBook Pro 13-inch',
    description:
      'MacBook Pro 2021 with a mini-LED display, the M1 Pro chip and up to 19 hours of battery life. Ships with a one-year warranty.',
    price: 1749,
    discountPercentage: 11.02,
    rating: 4.57,
    stock: 83,
    brand: 'Apple',
    category: 'laptops',
    imageId: 6,
    images: [1, 2, 3, 4],
  },
  {
    title: 'Samsung Galaxy Book S (2020)',
    description:
      'A 13.3-inch ultralight laptop with an Intel Lakefield chip and 8GB of RAM. Built for working from anywhere.',
    price: 1099,
    discountPercentage: 4.15,
    rating: 4.25,
    stock: 50,
    brand: 'Samsung',
    category: 'laptops',
    imageId: 7,
    images: [1, 2, 3],
  },
  {
    title: 'Apple Vision Pro',
    description:
      'Style and speed. Stand out on HD video calls backed by studio mics. Capture ideas on the vibrant touchscreen.',
    price: 1499,
    discountPercentage: 10.23,
    rating: 4.43,
    stock: 68,
    brand: 'Apple',
    // A face-worn headset, not a notebook. It is the one product that keeps the
    // audio category populated.
    category: 'audio',
    imageId: 8,
    images: [1, 2, 3, 4],
  },
  {
    title: 'Infinix INBOOK X1',
    description:
      'Infinix Inbook X1 Ci3 10th Gen, 8GB RAM, 256GB storage, 14-inch display, Windows 10, grey. One-year warranty included.',
    price: 1099,
    discountPercentage: 11.83,
    rating: 4.54,
    stock: 96,
    brand: 'Infinix',
    category: 'laptops',
    imageId: 9,
    images: [1, 2, 3, 4],
  },
  {
    title: 'HP Pavilion 15-DK1056WM',
    description:
      'Gaming laptop with a 10th Gen Core i5, 8GB RAM, a 256GB SSD and an NVIDIA GTX 1650 4GB, running Windows 10.',
    price: 1099,
    discountPercentage: 6.18,
    rating: 4.43,
    stock: 89,
    brand: 'HP',
    category: 'laptops',
    imageId: 10,
    images: [1, 2, 3],
  },
  {
    title: 'Impression of Acqua Di Gio Attar Oil',
    description:
      'Mega discount. A concentrated attar perfume oil inspired by Acqua di Gio by Giorgio Armani.',
    price: 13,
    discountPercentage: 8.4,
    rating: 4.26,
    stock: 65,
    brand: 'Impression of Acqua Di Gio',
    category: 'fragrances',
    imageId: 11,
    images: [1, 2, 3],
  },
  {
    title: 'Royal Mirage Sport Brown Perfume',
    description: 'Royal Mirage Sport Brown perfume for men and women, 120ml.',
    price: 40,
    discountPercentage: 15.66,
    rating: 4,
    stock: 52,
    brand: 'Royal Mirage',
    category: 'fragrances',
    imageId: 12,
    images: [1, 2, 3, 4],
  },
  {
    title: 'Fog Scent Xpressio Perfume',
    description: 'A cool, long-lasting 100ml fragrance for men.',
    price: 13,
    discountPercentage: 8.14,
    rating: 4.59,
    stock: 61,
    brand: 'Fog Scent Xpressio',
    category: 'fragrances',
    imageId: 13,
    images: [1, 2, 3, 4],
  },
  {
    title: 'Al Munakh Non-Alcoholic Perfume Oil',
    description:
      'Al Munakh by Mahal Al Musk. Our impression of the climate, in a 6ml non-alcoholic concentrated perfume oil.',
    price: 120,
    discountPercentage: 15.6,
    rating: 4.21,
    stock: 114,
    brand: 'Al Munakh',
    category: 'fragrances',
    imageId: 14,
    images: [1, 2, 3],
  },
  {
    title: 'Al-Rehab Eau De Parfum Spray',
    description:
      'Genuine Al-Rehab spray perfume from the UAE, Saudi Arabia and Yemen. High quality.',
    price: 30,
    discountPercentage: 10.99,
    rating: 4.7,
    stock: 105,
    brand: 'Lord Al-Rehab',
    category: 'fragrances',
    imageId: 15,
    images: [1, 2, 3, 4],
  },
  {
    title: "L'Oréal Paris Hyaluronic Acid Serum",
    description:
      "L'Oréal Paris Hyaluron Expert Replumping Serum, formulated with 1.5% hyaluronic acid for visibly plumper skin.",
    price: 19,
    discountPercentage: 13.31,
    rating: 4.83,
    stock: 110,
    brand: "L'Oréal Paris",
    category: 'skincare',
    imageId: 16,
    images: [2, 3, 4],
  },
  {
    title: 'Tea Tree Oil 30ml',
    description:
      'Tea tree oil contains compounds including terpinen-4-ol, which has been shown to kill certain bacteria.',
    price: 12,
    discountPercentage: 4.09,
    rating: 4.52,
    stock: 78,
    brand: 'Hemani Tea',
    category: 'skincare',
    imageId: 17,
    images: [1, 2, 3],
  },
  {
    title: 'Dermive Oil Free Moisturizer 100ml',
    description:
      'Specifically formulated with ceramides, hyaluronic acid and sunscreen for an SPF 20 oil-free finish.',
    price: 40,
    discountPercentage: 13.1,
    rating: 4.56,
    stock: 88,
    brand: 'Dermive',
    category: 'skincare',
    imageId: 18,
    images: [1, 2, 3, 4],
  },
  {
    title: 'Rorec White Rice Collagen Serum',
    description: 'Collagen and hyaluronic acid white face serum, 15ml net weight.',
    price: 46,
    discountPercentage: 10.68,
    rating: 4.42,
    stock: 54,
    brand: 'ROREC White Rice',
    category: 'skincare',
    imageId: 19,
    images: [1, 2, 3, 4],
  },
  {
    title: 'Fair & Clear Freckle Treatment Cream 15g',
    description:
      "Pakistan's only pure freckle cream, which helps fade freckles, dark spots and pigment. Mercury level is 0%, so there are no side effects.",
    price: 70,
    discountPercentage: 16.99,
    rating: 4.06,
    stock: 140,
    brand: 'Fair & Clear',
    category: 'skincare',
    imageId: 20,
    images: [1, 2, 3, 4],
  },
  {
    title: 'Daal Masoor 500g',
    description: 'Fine quality branded lentils. Keep in a cool, dry place.',
    price: 20,
    discountPercentage: 4.81,
    rating: 4.44,
    stock: 133,
    brand: 'Saaf & Khaas',
    category: 'groceries',
    imageId: 21,
    images: [1, 2, 3],
  },
  {
    title: 'Elbow Macaroni 400g',
    description: 'Bake Parlor big elbow macaroni, 400g.',
    price: 14,
    discountPercentage: 15.58,
    rating: 4.57,
    stock: 146,
    brand: 'Bake Parlor Big',
    category: 'groceries',
    imageId: 22,
    images: [1, 2, 3],
  },
  {
    title: 'Orange Essence Food Flavour 50g',
    description: 'Orange essence food flavour for cakes and baking.',
    price: 14,
    discountPercentage: 8.04,
    rating: 4.85,
    stock: 26,
    brand: 'Baking Food Items',
    category: 'groceries',
    imageId: 23,
    images: [1, 2, 3, 4],
  },
  {
    title: 'Fauji Cereals Muesli Fruit Nuts 250g',
    description:
      'Original Fauji cereal muesli with fruit, nuts and flakes. A ready-to-eat breakfast cereal, 250g box.',
    price: 46,
    discountPercentage: 16.8,
    rating: 4.94,
    stock: 113,
    brand: 'Fauji',
    category: 'groceries',
    imageId: 24,
    images: [1, 2, 3, 4],
  },
  {
    title: 'Dry Rose Flower Powder (Gulab) 50g',
    description:
      'Dry rose flower powder, or gulab powder, 50g. Traditionally used to treat wounds and in cooking.',
    price: 70,
    discountPercentage: 13.58,
    rating: 4.87,
    stock: 47,
    brand: 'Dry Rose',
    category: 'groceries',
    imageId: 25,
    images: [1, 2, 3, 4],
  },
  {
    title: 'Macrame Wall Hanging Shelf',
    description: 'Boho decor plant hanger for home wall decoration. A macrame wall hanging shelf.',
    price: 41,
    discountPercentage: 17.86,
    rating: 4.08,
    stock: 131,
    brand: 'Boho Decor',
    category: 'home-decoration',
    imageId: 26,
    images: [1, 2, 3, 4],
  },
  {
    title: 'Wooden Birds Wall Art Set of 6',
    description:
      'Package includes six birds with adhesive tape. 3D shaped wooden birds in laminated 3.5mm MDF.',
    price: 51,
    discountPercentage: 15.58,
    rating: 4.41,
    stock: 17,
    brand: 'Flying Wooden',
    category: 'home-decoration',
    imageId: 27,
    images: [1, 2, 3, 4],
  },
  {
    title: '3D LED Wall Sticker Light',
    description:
      '3D LED lamp sticker wall art with a light on/off button. Cell operated, battery included.',
    price: 20,
    discountPercentage: 16.49,
    rating: 4.82,
    stock: 54,
    brand: 'LED Lights',
    category: 'home-decoration',
    imageId: 28,
    images: [1, 2, 3, 4],
  },
  {
    title: 'Ceramic Vase with Brass Fruit Plate',
    description:
      'Handcrafted Chinese-style art for a luxury palace, hotel villa or mansion. A ceramic vase with a brass fruit plate.',
    price: 60,
    discountPercentage: 15.34,
    rating: 4.44,
    stock: 7,
    brand: 'Luxury Palace',
    category: 'home-decoration',
    imageId: 29,
    images: [1, 2, 3, 4],
  },
  {
    title: 'Metal Key Hooks, 4 Pack',
    description:
      'Attractive design in metallic material. Four key hooks that are reliable, durable and of premium quality.',
    price: 30,
    discountPercentage: 2.92,
    rating: 4.92,
    stock: 54,
    brand: 'Golden',
    category: 'home-decoration',
    imageId: 30,
    images: [1, 2, 3],
  },
];
