import { getPayload } from "payload";
import config from "../payload.config";
import { richTextPlain, textToLexical } from "../fields/richTextField";

/**
 * Starting content for Récolte de Saison: shelves, a first range of jars and the site's words.
 * Safe to run again: it adds only what is missing (by page address) and fills only empty site
 * fields. Products are added as drafts unless RECOLTE_PUBLISH=1, so nothing sample-priced goes
 * live by accident. Run: pnpm seed:recolte
 */

const categories = [
  { slug: "mut", name: "Mứt", nameEn: "Jams", nameFr: "Confitures", intro: "Trái cây chín nấu chậm, ít đường, để phết, để nếm, để tặng.", introEn: "Ripe fruit, slow-cooked with little sugar: to spread, to taste, to give.", order: 1 },
  { slug: "xot", name: "Xốt", nameEn: "Sauces", nameFr: "Sauces", intro: "Xốt trái cây và xốt mặn cho bữa tối: chấm, rưới, ướp.", introEn: "Fruit and savoury sauces for dinner: to dip, to pour, to marinate.", order: 2 },
  { slug: "siro", name: "Siro", nameEn: "Syrups", nameFr: "Sirops", intro: "Siro thảo mộc và trái cây cho đồ uống, cocktail, bánh.", introEn: "Herb and fruit syrups for drinks, cocktails and cakes.", order: 3 },
  { slug: "hop-qua", name: "Hộp quà", nameEn: "Gift boxes", nameFr: "Coffrets", intro: "Những hũ hợp nhau, xếp sẵn trong hộp gỗ.", introEn: "Jars that belong together, packed in a wooden box.", order: 4 },
];

type P = {
  slug: string; cat: string; name: string; nameEn: string; nameFr: string; tagline: string; taglineEn: string; price: number; comparePrice?: number;
  size: string; sizeEn: string; color: string; origin: string; originEn: string; sugar?: string; sugarEn?: string; ingredients: string; ingredientsEn: string;
  pairing: string; pairingEn: string; season: string[]; badges?: string[]; featured?: boolean; stock?: string; batch: string;
  description: string; descriptionEn: string;
};

const products: P[] = [
  /* ── The first range ─────────────────────────────────────────────── */
  {
    slug: "mut-dau-da-lat", cat: "mut", name: "Mứt dâu Đà Lạt", nameEn: "Đà Lạt strawberry jam", nameFr: "Confiture de fraises",
    tagline: "Dâu chín cây, nấu chậm trong nồi đồng.", taglineEn: "Vine-ripe strawberries, slow-cooked in a copper pot.",
    price: 145000, size: "220g · hũ thủy tinh", sizeEn: "220g · glass jar", color: "#b3202f", origin: "Đà Lạt, Lâm Đồng", originEn: "Đà Lạt, Lâm Đồng",
    sugar: "Ít đường · 45%", sugarEn: "Low sugar · 45%",
    ingredients: "Dâu tây Đà Lạt 62%, đường mía, nước cốt chanh.", ingredientsEn: "Đà Lạt strawberries 62%, cane sugar, lemon juice.",
    pairing: "Bánh mì nướng bơ, sữa chua Hy Lạp, scone, phô mai tươi.", pairingEn: "Buttered toast, Greek yoghurt, scones, fresh cheese.",
    season: ["12", "1", "2", "3"], badges: ["best"], featured: true, batch: "Mẻ 14 · 12/2026",
    description: "Dâu được hái khi đã đỏ tới cuống, rửa và cắt đôi ngay trong ngày.\nChúng tôi nấu từng mẻ nhỏ năm ký trong nồi đồng, vừa đủ để dâu giữ miếng và mùi thơm, không cô đặc tới mức mất màu.",
    descriptionEn: "The strawberries are picked when they are red to the stem, then washed and halved the same day.\nWe cook them in small five-kilo batches in a copper pot, just long enough for the fruit to keep its pieces and its scent, never so long that it loses its colour.",
  },
  {
    slug: "mut-xoai-cat-chanh-day", cat: "mut", name: "Mứt xoài cát & chanh dây", nameEn: "Mango & passion fruit jam", nameFr: "Mangue & fruit de la passion",
    tagline: "Xoài cát Hòa Lộc, một chút chua của chanh dây.", taglineEn: "Hòa Lộc mangoes with a little sharpness of passion fruit.",
    price: 155000, size: "220g · hũ thủy tinh", sizeEn: "220g · glass jar", color: "#e39b1b", origin: "Cái Bè, Tiền Giang", originEn: "Cái Bè, Tiền Giang",
    sugar: "Ít đường · 40%", sugarEn: "Low sugar · 40%",
    ingredients: "Xoài cát Hòa Lộc 55%, chanh dây 12%, đường mía, nước cốt chanh.", ingredientsEn: "Hòa Lộc mango 55%, passion fruit 12%, cane sugar, lemon juice.",
    pairing: "Panna cotta, bánh crêpe, gà nướng, phô mai brie.", pairingEn: "Panna cotta, crêpes, roast chicken, brie.",
    season: ["4", "5", "6"], badges: ["new"], featured: true, batch: "Mẻ 6 · 06/2026",
    description: "Xoài cát chín cây cho vị ngọt sâu như mật; chanh dây giữ cho hũ mứt luôn tươi.\nĂn lạnh với sữa chua buổi sáng, hoặc rưới lên miếng gà nướng vào buổi tối.",
    descriptionEn: "Tree-ripened Hòa Lộc mangoes are as deep and sweet as honey; passion fruit keeps the jar bright.\nEat it cold with yoghurt in the morning, or spoon it over roast chicken at night.",
  },
  {
    slug: "mut-tac-mat-ong", cat: "mut", name: "Mứt tắc mật ong", nameEn: "Kumquat & honey marmalade", nameFr: "Marmelade de kumquat au miel",
    tagline: "Marmalade của mùa Tết, đắng nhẹ, thơm vỏ.", taglineEn: "The marmalade of Tết: gently bitter, full of peel.",
    price: 135000, size: "200g · hũ thủy tinh", sizeEn: "200g · glass jar", color: "#e8731a", origin: "Cái Mơn, Bến Tre", originEn: "Cái Mơn, Bến Tre",
    sugar: "Mật ong rừng & đường mía", sugarEn: "Wild honey & cane sugar",
    ingredients: "Tắc 60%, đường mía, mật ong rừng 8%.", ingredientsEn: "Kumquats 60%, cane sugar, wild honey 8%.",
    pairing: "Trà nóng, bánh mì sourdough, vịt quay, cocktail whisky.", pairingEn: "Hot tea, sourdough, roast duck, whisky cocktails.",
    season: ["12", "1"], badges: ["limited", "gift"], featured: true, batch: "Mẻ 3 · 12/2026",
    description: "Những trái tắc vàng của làng hoa Cái Mơn, thái lát mỏng cả vỏ, ngâm qua đêm rồi nấu với mật ong rừng.\nVị đắng nhẹ của vỏ là thứ làm nên một hũ marmalade đúng nghĩa.",
    descriptionEn: "Golden kumquats from the flower village of Cái Mơn, sliced thin with their peel, soaked overnight, then cooked with wild honey.\nThe soft bitterness of the peel is what makes a true marmalade.",
  },
  {
    slug: "mut-thom-que", cat: "mut", name: "Mứt thơm & quế Trà My", nameEn: "Pineapple & Trà My cinnamon jam", nameFr: "Ananas à la cannelle",
    tagline: "Thơm Đồng Giao, quế Trà My, ấm như một buổi chiều.", taglineEn: "Đồng Giao pineapple and Trà My cinnamon, warm as an afternoon.",
    price: 135000, size: "220g · hũ thủy tinh", sizeEn: "220g · glass jar", color: "#d9a520", origin: "Đồng Giao, Ninh Bình", originEn: "Đồng Giao, Ninh Bình",
    sugar: "Ít đường · 45%", sugarEn: "Low sugar · 45%",
    ingredients: "Thơm 60%, đường mía, quế Trà My, nước cốt chanh.", ingredientsEn: "Pineapple 60%, cane sugar, Trà My cinnamon, lemon juice.",
    pairing: "Bánh tart, kem vani, thịt heo quay, phô mai cheddar.", pairingEn: "Tarts, vanilla ice cream, roast pork, cheddar.",
    season: ["4", "5", "6", "7"], batch: "Mẻ 9 · 07/2026",
    description: "Thơm chín vàng thái hạt lựu, nấu cùng thanh quế Trà My cho tới khi trong và bóng.",
    descriptionEn: "Golden pineapple, diced and cooked with a stick of Trà My cinnamon until clear and glossy.",
  },
  {
    slug: "xot-me-chua-ngot", cat: "xot", name: "Xốt me chua ngọt", nameEn: "Sweet & sour tamarind sauce", nameFr: "Sauce tamarin",
    tagline: "Me Thái chín, đường thốt nốt, chút ớt hiểm.", taglineEn: "Ripe tamarind, palm sugar, a touch of bird's eye chilli.",
    price: 125000, size: "250ml · chai thủy tinh", sizeEn: "250ml · glass bottle", color: "#6b3a1f", origin: "Tây Ninh", originEn: "Tây Ninh",
    sugar: "Đường thốt nốt", sugarEn: "Palm sugar",
    ingredients: "Cơm me 45%, đường thốt nốt, nước mắm, tỏi, ớt hiểm.", ingredientsEn: "Tamarind pulp 45%, palm sugar, fish sauce, garlic, bird's eye chilli.",
    pairing: "Tôm chiên, gỏi, sườn nướng, chả giò.", pairingEn: "Fried prawns, salads, grilled ribs, spring rolls.",
    season: ["1", "2", "3"], badges: ["best"], featured: true, batch: "Mẻ 11 · 11/2026",
    description: "Xốt chấm quen thuộc của bếp Việt, nấu lại theo cách của nhà bếp House of Senses: chua trước, ngọt sau, cay ở cuối.",
    descriptionEn: "A classic Vietnamese dipping sauce, cooked the House of Senses way: sour first, then sweet, with the heat at the end.",
  },
  {
    slug: "xot-chanh-day-ot", cat: "xot", name: "Xốt chanh dây & ớt", nameEn: "Passion fruit & chilli sauce", nameFr: "Sauce passion pimentée",
    tagline: "Chua, thơm, cay vừa: cho hải sản và đồ nướng.", taglineEn: "Sharp, fragrant, gently hot: for seafood and the grill.",
    price: 125000, size: "250ml · chai thủy tinh", sizeEn: "250ml · glass bottle", color: "#c98a12", origin: "Lâm Đồng", originEn: "Lâm Đồng",
    sugar: "Ít đường", sugarEn: "Low sugar",
    ingredients: "Chanh dây 50%, đường mía, ớt sừng, gừng, muối biển.", ingredientsEn: "Passion fruit 50%, cane sugar, red chilli, ginger, sea salt.",
    pairing: "Cá hồi áp chảo, mực nướng, gà rán, salad.", pairingEn: "Seared salmon, grilled squid, fried chicken, salads.",
    season: ["6", "7", "8", "9"], badges: ["new"], batch: "Mẻ 4 · 09/2026",
    description: "Một chai xốt cho những bữa tối không muốn nghĩ nhiều: rưới lên cá, chấm với mực, trộn salad.",
    descriptionEn: "A bottle for the nights you'd rather not think about dinner: pour it over fish, dip squid in it, toss it through a salad.",
  },
  {
    slug: "siro-gung-sa", cat: "siro", name: "Siro gừng sả", nameEn: "Ginger & lemongrass syrup", nameFr: "Sirop gingembre & citronnelle",
    tagline: "Pha soda, pha trà, pha cocktail.", taglineEn: "For soda, for tea, for cocktails.",
    price: 165000, size: "350ml · chai thủy tinh", sizeEn: "350ml · glass bottle", color: "#c7a64a", origin: "Củ Chi", originEn: "Củ Chi",
    sugar: "Đường mía", sugarEn: "Cane sugar",
    ingredients: "Gừng tươi, sả, đường mía, nước cốt chanh.", ingredientsEn: "Fresh ginger, lemongrass, cane sugar, lemon juice.",
    pairing: "Soda và lá bạc hà, trà nóng, cocktail gin, rưới bánh.", pairingEn: "Soda and mint, hot tea, gin cocktails, drizzled over cake.",
    season: ["8", "9", "10", "11"], batch: "Mẻ 7 · 10/2026",
    description: "Gừng già và sả hái buổi sáng, ngâm qua đêm rồi nấu nhẹ lửa. Một phần siro, bốn phần soda đá.",
    descriptionEn: "Mature ginger and lemongrass picked in the morning, steeped overnight, then simmered. One part syrup, four parts soda on ice.",
  },
  {
    slug: "hop-qua-bon-mua", cat: "hop-qua", name: "Hộp quà Bốn Mùa", nameEn: "Four Seasons gift box", nameFr: "Coffret Quatre Saisons",
    tagline: "Bốn hũ nhỏ của bốn mùa, trong hộp gỗ thông.", taglineEn: "Four small jars from four seasons, in a pine box.",
    price: 520000, comparePrice: 580000, size: "4 × 110g · hộp gỗ", sizeEn: "4 × 110g · wooden box", color: "#7a1e2c", origin: "Nhiều vùng", originEn: "Several regions",
    ingredients: "Mứt dâu Đà Lạt, mứt xoài cát & chanh dây, mứt tắc mật ong, mứt thơm & quế (mỗi hũ 110g).",
    ingredientsEn: "Đà Lạt strawberry, mango & passion fruit, kumquat & honey, pineapple & cinnamon (110g each).",
    pairing: "Quà Tết, quà cảm ơn, một bữa sáng cuối tuần.", pairingEn: "A Tết present, a thank-you, a weekend breakfast.",
    season: [], badges: ["gift"], featured: true, batch: "Tết 2027",
    description: "Bốn hũ nhỏ cho bốn mùa trái cây Việt, xếp trong hộp gỗ thông có khắc tên Récolte de Saison, kèm thiệp viết tay.\nNhận khắc tên và in thiệp riêng cho đơn quà công ty.",
    descriptionEn: "Four small jars for four seasons of Vietnamese fruit, packed in a pine box engraved with Récolte de Saison, with a handwritten card.\nWe engrave names and print cards for company orders.",
  },

  /* ── The second range: more jams and sauces ──────────────────────── */
  {
    slug: "mut-vai-thieu-hoa-hong", cat: "mut", name: "Mứt vải thiều & hoa hồng", nameEn: "Lychee & rose jam", nameFr: "Litchi à la rose",
    tagline: "Vải Lục Ngạn đầu hạ, vài cánh hồng cổ Sa Pa.", taglineEn: "Early-summer Lục Ngạn lychees with a few Sa Pa rose petals.",
    price: 165000, size: "200g · hũ thủy tinh", sizeEn: "200g · glass jar", color: "#d77a86", origin: "Lục Ngạn, Bắc Giang", originEn: "Lục Ngạn, Bắc Giang",
    sugar: "Ít đường · 40%", sugarEn: "Low sugar · 40%",
    ingredients: "Vải thiều 60%, đường mía, nước cốt chanh, cánh hồng cổ sấy 0,5%.", ingredientsEn: "Lychees 60%, cane sugar, lemon juice, dried heirloom rose petals 0.5%.",
    pairing: "Bánh madeleine, kem tươi, rượu vang sủi, phô mai ricotta.", pairingEn: "Madeleines, fresh cream, sparkling wine, ricotta.",
    season: ["5", "6"], badges: ["new", "limited"], featured: true, batch: "Mẻ 2 · 06/2026",
    description: "Vải thiều chỉ có ba tuần mỗi năm. Chúng tôi bóc tay từng trái, giữ nguyên múi, nấu nhanh để vải còn trong.\nCuối mẻ thả vào một nắm cánh hồng cổ: thơm như một buổi sáng tháng Sáu.",
    descriptionEn: "Lychees last three weeks a year. We peel every one by hand, keep the flesh whole and cook it quickly so it stays translucent.\nAt the end of the batch goes a handful of heirloom rose petals: it smells like a June morning.",
  },
  {
    slug: "mut-thanh-long-chanh-xanh", cat: "mut", name: "Mứt thanh long ruột đỏ & chanh xanh", nameEn: "Red dragon fruit & lime jam", nameFr: "Pitaya & citron vert",
    tagline: "Màu hồng sẫm không cần phẩm, chua thanh của chanh.", taglineEn: "Deep magenta with no colouring, lifted with lime.",
    price: 135000, size: "220g · hũ thủy tinh", sizeEn: "220g · glass jar", color: "#b0195a", origin: "Hàm Thuận Nam, Bình Thuận", originEn: "Hàm Thuận Nam, Bình Thuận",
    sugar: "Ít đường · 40%", sugarEn: "Low sugar · 40%",
    ingredients: "Thanh long ruột đỏ 60%, đường mía, vỏ và nước cốt chanh xanh, hạt chia.", ingredientsEn: "Red dragon fruit 60%, cane sugar, lime zest and juice, chia seeds.",
    pairing: "Sữa chua, bánh pancake, chè khúc bạch, cocktail tequila.", pairingEn: "Yoghurt, pancakes, almond jelly, tequila cocktails.",
    season: ["5", "6", "7", "8"], batch: "Mẻ 5 · 08/2026",
    description: "Thanh long ruột đỏ cho màu hồng tím rực rỡ mà không cần một giọt phẩm màu.\nVì trái ngọt dịu, chúng tôi thêm vỏ chanh xanh bào và một chút hạt chia cho hũ mứt sánh tự nhiên.",
    descriptionEn: "Red dragon fruit gives a vivid magenta without a drop of colouring.\nThe fruit is mild, so we add grated lime zest and a few chia seeds to set the jam naturally.",
  },
  {
    slug: "mut-mang-cau-vani", cat: "mut", name: "Mứt mãng cầu xiêm & vani", nameEn: "Soursop & vanilla jam", nameFr: "Corossol à la vanille",
    tagline: "Chua ngọt như kem trái cây, vani Đắk Lắk.", taglineEn: "Tangy and creamy like a sorbet, with Đắk Lắk vanilla.",
    price: 155000, size: "220g · hũ thủy tinh", sizeEn: "220g · glass jar", color: "#e6d6a8", origin: "Chợ Lách, Bến Tre", originEn: "Chợ Lách, Bến Tre",
    sugar: "Mật hoa dừa", sugarEn: "Coconut blossom nectar",
    ingredients: "Mãng cầu xiêm 62%, mật hoa dừa, vani Đắk Lắk, nước cốt chanh.", ingredientsEn: "Soursop 62%, coconut blossom nectar, Đắk Lắk vanilla, lemon juice.",
    pairing: "Bánh flan, kem dừa, bánh quy bơ, sữa chua dẻo.", pairingEn: "Crème caramel, coconut ice cream, shortbread, set yoghurt.",
    season: ["3", "4", "5", "6"], badges: ["no-sugar"], batch: "Mẻ 3 · 05/2026",
    description: "Mãng cầu xiêm Chợ Lách được tách hạt bằng tay, giữ lại phần thịt xơ mềm.\nKhông dùng đường tinh luyện: vị ngọt đến từ mật hoa dừa Bến Tre và một trái vani Đắk Lắk chẻ đôi.",
    descriptionEn: "Chợ Lách soursop is seeded by hand, keeping its soft, fibrous flesh.\nNo refined sugar: the sweetness comes from Bến Tre coconut blossom nectar and a split Đắk Lắk vanilla pod.",
  },
  {
    slug: "mut-man-hau-vang-do", cat: "mut", name: "Mứt mận hậu & vang đỏ", nameEn: "Mộc Châu plum & red wine jam", nameFr: "Prune au vin rouge",
    tagline: "Mận Mộc Châu, vang Đà Lạt, một nhánh quế hồi.", taglineEn: "Mộc Châu plums, Đà Lạt red wine, a little star anise.",
    price: 165000, size: "220g · hũ thủy tinh", sizeEn: "220g · glass jar", color: "#6a1631", origin: "Mộc Châu, Sơn La", originEn: "Mộc Châu, Sơn La",
    sugar: "Ít đường · 45%", sugarEn: "Low sugar · 45%",
    ingredients: "Mận hậu 58%, đường mía, vang đỏ Đà Lạt 8%, hoa hồi, quế.", ingredientsEn: "Mộc Châu plums 58%, cane sugar, Đà Lạt red wine 8%, star anise, cinnamon.",
    pairing: "Phô mai xanh, pa-tê gan, thịt vịt, bánh mì nho.", pairingEn: "Blue cheese, liver pâté, duck, raisin bread.",
    season: ["5", "6"], badges: ["limited"], batch: "Mẻ 1 · 06/2026",
    description: "Mận hậu Mộc Châu đỏ tím, chua gắt khi ăn sống, nấu lên lại thành một hũ mứt sâu và ấm.\nRượu vang đỏ Đà Lạt và hoa hồi biến nó thành người bạn của đĩa phô mai cuối bữa.",
    descriptionEn: "Mộc Châu plums are sharp when raw and turn deep and warm in the pot.\nĐà Lạt red wine and star anise make it the companion of an end-of-meal cheese board.",
  },
  {
    slug: "mut-buoi-nam-roi", cat: "mut", name: "Marmalade bưởi Năm Roi", nameEn: "Năm Roi pomelo marmalade", nameFr: "Marmelade de pamplemousse",
    tagline: "Tép bưởi mọng, vỏ thái chỉ, đắng nhẹ dễ chịu.", taglineEn: "Juicy pomelo pearls and shredded peel, pleasantly bitter.",
    price: 145000, size: "220g · hũ thủy tinh", sizeEn: "220g · glass jar", color: "#ef9f6a", origin: "Bình Minh, Vĩnh Long", originEn: "Bình Minh, Vĩnh Long",
    sugar: "Ít đường · 45%", sugarEn: "Low sugar · 45%",
    ingredients: "Tép bưởi Năm Roi 50%, vỏ bưởi 10%, đường mía, nước cốt chanh.", ingredientsEn: "Năm Roi pomelo pearls 50%, pomelo peel 10%, cane sugar, lemon juice.",
    pairing: "Bánh mì nướng, cá hồi xông khói, gỏi gà, trà Earl Grey.", pairingEn: "Toast, smoked salmon, chicken salad, Earl Grey.",
    season: ["8", "9", "10", "11", "12"], badges: ["gift"], batch: "Mẻ 8 · 11/2026",
    description: "Bưởi Năm Roi ít hạt, tép mọng nước. Chúng tôi trụng vỏ ba lần để bớt đắng, rồi nấu cùng tép bưởi tách bằng tay.\nĐây là hũ marmalade cho những ai thấy cam quá ngọt.",
    descriptionEn: "Năm Roi pomelos have few seeds and juicy pearls. We blanch the peel three times to soften its bitterness, then cook it with hand-separated pearls.\nThe marmalade for anyone who finds orange too sweet.",
  },
  {
    slug: "kem-sua-ca-phe", cat: "mut", name: "Kem sữa cà phê Buôn Ma Thuột", nameEn: "Buôn Ma Thuột coffee milk jam", nameFr: "Confiture de lait au café",
    tagline: "Sữa nấu caramel chậm với Robusta rang mộc.", taglineEn: "Milk slowly caramelised with plain-roasted Robusta.",
    price: 175000, size: "200g · hũ thủy tinh", sizeEn: "200g · glass jar", color: "#7a4a2a", origin: "Buôn Ma Thuột, Đắk Lắk", originEn: "Buôn Ma Thuột, Đắk Lắk",
    sugar: "Đường mía", sugarEn: "Cane sugar",
    ingredients: "Sữa tươi Mộc Châu 70%, đường mía, cà phê Robusta rang mộc 3%, muối biển.", ingredientsEn: "Mộc Châu fresh milk 70%, cane sugar, plain-roasted Robusta 3%, sea salt.",
    pairing: "Bánh mì nướng, bánh crêpe, kem vani, một ly cà phê sữa đá.", pairingEn: "Toast, crêpes, vanilla ice cream, an iced milk coffee.",
    season: [], badges: ["best", "new"], featured: true, batch: "Mẻ 10 · 12/2026",
    description: "Không phải trái cây, nhưng là hũ được hỏi nhiều nhất ở bàn ăn sáng của House of Senses.\nSữa tươi khuấy bốn tiếng trên lửa nhỏ tới khi thành màu hổ phách, thêm cà phê Robusta Buôn Ma Thuột và một nhúm muối biển. Như cà phê sữa đá, nhưng phết được.",
    descriptionEn: "Not fruit, but the jar people ask for most at the House of Senses breakfast table.\nFresh milk stirred for four hours over a low flame until amber, with Buôn Ma Thuột Robusta and a pinch of sea salt. Like an iced milk coffee you can spread.",
  },
  {
    slug: "sa-te-tom-kho", cat: "xot", name: "Sa tế tôm khô", nameEn: "Dried shrimp chilli crisp", nameFr: "Huile pimentée aux crevettes",
    tagline: "Giòn, thơm, cay: tôm khô Cà Mau, ớt, sả, tỏi phi.", taglineEn: "Crunchy, fragrant, hot: Cà Mau dried shrimp, chilli, lemongrass, fried garlic.",
    price: 145000, size: "180g · hũ thủy tinh", sizeEn: "180g · glass jar", color: "#a32a17", origin: "Cà Mau", originEn: "Cà Mau",
    ingredients: "Dầu đậu phộng, tôm khô Cà Mau 18%, ớt khô, sả, tỏi, hành tím, đường, nước mắm.", ingredientsEn: "Peanut oil, Cà Mau dried shrimp 18%, dried chilli, lemongrass, garlic, shallots, sugar, fish sauce.",
    pairing: "Phở, hủ tiếu, trứng ốp la, cơm chiên, bánh mì.", pairingEn: "Phở, noodle soups, fried eggs, fried rice, bánh mì.",
    season: [], badges: ["best"], featured: true, batch: "Mẻ 21 · 12/2026",
    description: "Hũ nằm sẵn trên bàn bếp nhân viên của House of Senses, giờ có tên trên nhãn.\nTôm khô Cà Mau giã thô, phi cùng sả, tỏi và ớt khô tới khi giòn tan. Một thìa cho tô phở, hai thìa cho đĩa trứng.",
    descriptionEn: "The jar that has always sat on the House of Senses staff table, now with a label.\nCà Mau dried shrimp, roughly pounded and fried with lemongrass, garlic and dried chilli until crisp. One spoon for a bowl of phở, two for a plate of eggs.",
  },
  {
    slug: "xot-tieu-xanh-phu-quoc", cat: "xot", name: "Xốt tiêu xanh Phú Quốc", nameEn: "Phú Quốc green pepper sauce", nameFr: "Sauce au poivre vert",
    tagline: "Tiêu xanh tươi, bơ, rượu cognac: cho bò bít tết.", taglineEn: "Fresh green peppercorns, butter and cognac: for steak.",
    price: 155000, size: "200ml · chai thủy tinh", sizeEn: "200ml · glass bottle", color: "#5b6b2e", origin: "Phú Quốc, Kiên Giang", originEn: "Phú Quốc, Kiên Giang",
    ingredients: "Kem tươi, tiêu xanh Phú Quốc 8%, nước dùng bò, bơ, cognac, hành tím, muối.", ingredientsEn: "Cream, Phú Quốc green peppercorns 8%, beef stock, butter, cognac, shallots, salt.",
    pairing: "Bò bít tết, sườn cừu, khoai tây chiên, gà áp chảo.", pairingEn: "Steak, lamb chops, chips, pan-fried chicken.",
    season: ["2", "3", "4"], badges: ["new"], batch: "Mẻ 2 · 03/2026",
    description: "Công thức xốt tiêu của bếp Red Bistro, đóng chai cho bữa tối ở nhà.\nTiêu xanh Phú Quốc hái non, giữ cả chùm, nấu với kem, nước dùng bò và một chút cognac. Hâm nóng, rưới lên miếng bò vừa nghỉ.",
    descriptionEn: "The Red Bistro kitchen's pepper sauce, bottled for dinner at home.\nYoung Phú Quốc green peppercorns, kept on the stem, cooked with cream, beef stock and a dash of cognac. Warm it and pour it over a rested steak.",
  },
  {
    slug: "cham-cheo-tay-bac", cat: "xot", name: "Chẩm chéo Tây Bắc", nameEn: "Northwest chẩm chéo dip", nameFr: "Condiment du Nord-Ouest",
    tagline: "Mắc khén, ớt nướng, rau thơm núi: chấm gì cũng hợp.", taglineEn: "Mắc khén pepper, charred chilli, mountain herbs: good with everything.",
    price: 115000, size: "150g · hũ thủy tinh", sizeEn: "150g · glass jar", color: "#7d5a2c", origin: "Mộc Châu, Sơn La", originEn: "Mộc Châu, Sơn La",
    ingredients: "Ớt nướng, mắc khén, tỏi, gừng, húng lủi, muối, dầu.", ingredientsEn: "Charred chilli, mắc khén pepper, garlic, ginger, mint, salt, oil.",
    pairing: "Thịt nướng, xôi, gà luộc, rau luộc, cá nướng.", pairingEn: "Grilled meat, sticky rice, poached chicken, boiled greens, grilled fish.",
    season: ["10", "11", "12"], batch: "Mẻ 4 · 11/2026",
    description: "Món chấm của người Thái vùng Tây Bắc: ớt nướng trên than, giã cùng mắc khén rang thơm, tỏi và rau rừng.\nVị tê nhẹ của mắc khén là thứ bạn sẽ nhớ.",
    descriptionEn: "The dipping condiment of the Thái people of the Northwest: chillies charred over coals, pounded with toasted mắc khén pepper, garlic and wild herbs.\nThe gentle tingle of mắc khén is what stays with you.",
  },
  {
    slug: "chutney-xoai-xanh", cat: "xot", name: "Chutney xoài xanh & rau răm", nameEn: "Green mango & Vietnamese mint chutney", nameFr: "Chutney de mangue verte",
    tagline: "Chua giòn, cay nồng, thơm rau răm.", taglineEn: "Sour, crunchy and hot, with Vietnamese mint.",
    price: 125000, size: "200g · hũ thủy tinh", sizeEn: "200g · glass jar", color: "#9aab3c", origin: "Cao Lãnh, Đồng Tháp", originEn: "Cao Lãnh, Đồng Tháp",
    sugar: "Đường thốt nốt", sugarEn: "Palm sugar",
    ingredients: "Xoài xanh 55%, giấm táo, đường thốt nốt, gừng, ớt, rau răm, hạt mù tạt.", ingredientsEn: "Green mango 55%, cider vinegar, palm sugar, ginger, chilli, Vietnamese mint, mustard seeds.",
    pairing: "Phô mai cheddar, cà ri, thịt nguội, cá chiên.", pairingEn: "Cheddar, curries, cold cuts, fried fish.",
    season: ["2", "3", "4"], batch: "Mẻ 3 · 04/2026",
    description: "Xoài non đầu mùa của Cao Lãnh, chua tới chảy nước miếng, nấu kiểu chutney với giấm táo và đường thốt nốt.\nRau răm thêm vào cuối cùng để giữ mùi thơm cay rất Việt.",
    descriptionEn: "Early-season green mangoes from Cao Lãnh, mouth-wateringly sour, cooked as a chutney with cider vinegar and palm sugar.\nVietnamese mint goes in last to keep its peppery, very Vietnamese scent.",
  },
  {
    slug: "xot-man-ngu-vi", cat: "xot", name: "Xốt mận & ngũ vị hương", nameEn: "Plum & five-spice sauce", nameFr: "Sauce prune aux cinq épices",
    tagline: "Cho vịt quay, sườn nướng và những bữa tiệc.", taglineEn: "For roast duck, glazed ribs and feasts.",
    price: 135000, size: "250ml · chai thủy tinh", sizeEn: "250ml · glass bottle", color: "#4f1428", origin: "Bắc Hà, Lào Cai", originEn: "Bắc Hà, Lào Cai",
    sugar: "Mật ong", sugarEn: "Honey",
    ingredients: "Mận Tam Hoa 50%, mật ong, xì dầu, gừng, tỏi, ngũ vị hương.", ingredientsEn: "Tam Hoa plums 50%, honey, soy sauce, ginger, garlic, five-spice.",
    pairing: "Vịt quay, sườn heo nướng, bánh bao, cánh gà.", pairingEn: "Roast duck, pork ribs, steamed buns, chicken wings.",
    season: ["5", "6", "7"], batch: "Mẻ 2 · 07/2026",
    description: "Mận Tam Hoa Bắc Hà nấu với mật ong, xì dầu và ngũ vị hương thành một thứ xốt bóng, sánh.\nPhết lên vịt mười phút cuối khi nướng, hoặc chấm cùng bánh bao.",
    descriptionEn: "Bắc Hà Tam Hoa plums cooked with honey, soy and five-spice into a glossy, thick sauce.\nBrush it on a duck for the last ten minutes of roasting, or dip steamed buns in it.",
  },
  {
    slug: "hop-qua-bua-toi", cat: "hop-qua", name: "Hộp quà Bữa Tối", nameEn: "Dinner gift box", nameFr: "Coffret Dîner",
    tagline: "Ba chai xốt và một hũ sa tế cho người mê nấu ăn.", taglineEn: "Three sauces and a chilli crisp for someone who loves to cook.",
    price: 495000, comparePrice: 545000, size: "3 chai + 1 hũ · hộp giấy kraft", sizeEn: "3 bottles + 1 jar · kraft box", color: "#5a2418", origin: "Nhiều vùng", originEn: "Several regions",
    ingredients: "Xốt me chua ngọt, xốt tiêu xanh Phú Quốc, xốt mận & ngũ vị hương, sa tế tôm khô.", ingredientsEn: "Sweet & sour tamarind, Phú Quốc green pepper, plum & five-spice, dried shrimp chilli crisp.",
    pairing: "Quà tân gia, quà cho đầu bếp tại gia, tiệc cuối năm.", pairingEn: "A housewarming, a gift for a home cook, year-end parties.",
    season: [], badges: ["gift", "new"], batch: "Tết 2027",
    description: "Bốn món xốt cho bốn kiểu bữa tối: chiên, bít tết, quay và một thìa cay cho mọi thứ.\nXếp trong hộp kraft có ngăn, kèm thiệp công thức viết tay.",
    descriptionEn: "Four sauces for four kinds of dinner: fried, steak, roast, and a spoon of heat for everything.\nPacked in a divided kraft box with a handwritten recipe card.",
  },
];

const site = {
  announcement: {
    enabled: true,
    message: "Hộp quà Tết đã có · Miễn phí giao hàng nội thành TP.HCM cho đơn từ 500.000 ₫",
    messageEn: "Tết gift boxes are here · Free delivery in Ho Chi Minh City on orders from 500,000 ₫",
  },
  hero: {
    eyebrow: "Épicerie de saison · House of Senses",
    eyebrowEn: "Épicerie de saison · House of Senses",
    title: "Mùa nào thức nấy,\nđóng hũ, đóng chai.",
    titleEn: "Every season,\njarred and bottled.",
    text: "Mứt để phết, xốt để chấm và ướp, siro để pha: nấu từng mẻ nhỏ từ nông sản Việt đúng mùa, trong căn bếp của House of Senses. Không chất bảo quản, chỉ có nguyên liệu và thời gian.",
    textEn: "Jams to spread, sauces to dip and marinate, syrups to mix: cooked in small batches from Vietnamese produce in season, in the House of Senses kitchen. No preservatives: only the ingredients and time.",
  },
  promises: [
    { title: "Nông sản đúng mùa", titleEn: "Produce in season", text: "Trái cây, ớt, tiêu, thảo mộc: chỉ nấu khi vào mùa ngon nhất, từ những vườn chúng tôi biết tên.", textEn: "Fruit, chillies, pepper, herbs: cooked only at their best, from growers we know by name." },
    { title: "Nguyên liệu đi trước", titleEn: "The ingredient first", text: "Đường, muối, gia vị vừa đủ để giữ và tôn vị, không để át.", textEn: "Sugar, salt and spice: enough to keep and lift it, never to hide it." },
    { title: "Mẻ nhỏ, nấu tay", titleEn: "Small batches, by hand", text: "Nấu chậm từng mẻ, rót khi còn nóng vào hũ và chai thủy tinh.", textEn: "Cooked slowly a batch at a time, poured hot into glass jars and bottles." },
    { title: "Không chất bảo quản", titleEn: "No preservatives", text: "Không phẩm màu, không hương liệu, không chất làm đặc công nghiệp.", textEn: "No colouring, no flavouring, no industrial thickeners." },
  ],
  process: [
    { title: "Chọn", titleEn: "Choose", text: "Trái cây, ớt, tiêu, thảo mộc về bếp trong vòng một ngày từ lúc hái.", textEn: "Fruit, chillies, pepper and herbs reach the kitchen within a day of picking." },
    { title: "Nấu", titleEn: "Cook", text: "Từng mẻ nhỏ, khuấy tay, nếm từng chút cho tới khi vừa.", textEn: "Small batches, stirred by hand and tasted until it is just right." },
    { title: "Đóng hũ, đóng chai", titleEn: "Jar and bottle", text: "Rót nóng vào hũ, chai thủy tinh đã tiệt trùng, dán nhãn và ghi số mẻ bằng tay.", textEn: "Poured hot into sterilised glass jars and bottles, labelled, and numbered by hand." },
  ],
  pairings: [
    { title: "Phô mai & mứt tắc", titleEn: "Cheese & kumquat", text: "Một lát brie hay phô mai dê, một thìa mứt tắc mật ong, vài hạt óc chó. Đơn giản và đủ cho một buổi tối.", textEn: "A slice of brie or goat's cheese, a spoon of kumquat marmalade, a few walnuts. Simple, and enough for an evening." },
    { title: "Gỏi cuốn & xốt me", titleEn: "Rice-paper rolls & tamarind", text: "Gỏi cuốn tôm thịt chấm xốt me chua ngọt, rắc thêm đậu phộng rang giã dập.", textEn: "Prawn and pork rice-paper rolls dipped in sweet-sour tamarind sauce, with crushed roasted peanuts." },
    { title: "Soda gừng sả", titleEn: "Ginger lemongrass soda", text: "30ml siro gừng sả, 120ml soda, đá và lá bạc hà. Thêm 30ml gin nếu là cuối tuần.", textEn: "30ml ginger & lemongrass syrup, 120ml soda, ice and mint. Add 30ml gin at the weekend." },
  ],
  gifts: {
    title: "Quà biếu theo mùa",
    titleEn: "Seasonal gifts",
    text: "Hộp quà Tết, quà cảm ơn khách hàng, quà cho đội ngũ: chúng tôi chọn hũ theo mùa, khắc tên và viết thiệp cho từng đơn. Nhắn cho chúng tôi số lượng và ngày cần giao.",
    textEn: "Tết boxes, thank-you gifts for clients, presents for your team: we choose the jars by season, engrave names and write a card for every order. Tell us how many and when.",
  },
  storyTitle: "Một căn bếp, bốn mùa nông sản",
  storyTitleEn: "One kitchen, four seasons of produce",
  story: textToLexical(
    [
      "Récolte de Saison, tiếng Pháp nghĩa là “mùa thu hoạch”, bắt đầu từ căn bếp của House of Senses, nơi đầu bếp vẫn tự nấu mứt, xốt và siro cho món tráng miệng, món chấm và quầy bar của nhà hàng.",
      "Khách hỏi mua mang về, rồi hỏi tiếp khi nào có mẻ mới. Vậy là chúng tôi nấu nhiều hơn, theo đúng nhịp của trái cây Việt: dâu Đà Lạt cuối năm, xoài cát đầu hè, chanh dây mùa mưa, tắc khi Tết về; ớt, tiêu xanh và mắc khén cho những chai xốt.",
      "Mỗi hũ, mỗi chai là một mùa. Hết mùa là hết, và chúng tôi chờ năm sau.",
    ].join("\n"),
  ),
  storyEn: textToLexical(
    [
      "Récolte de Saison, French for “the season's harvest”, began in the House of Senses kitchen, where the chefs have always made their own jams, sauces and syrups for the restaurants' desserts, dipping bowls and bar.",
      "Guests asked to take a jar home, then asked when the next batch would be ready. So we cooked more, following the rhythm of Vietnamese fruit: Đà Lạt strawberries at the end of the year, mangoes in early summer, passion fruit in the rains, kumquats as Tết arrives; chillies, green pepper and mắc khén for the sauces.",
      "Each jar and bottle is a season. When the season ends, so do they, and we wait for next year.",
    ].join("\n"),
  ),
  signature: "— Bếp Récolte, House of Senses",
  signatureEn: "— The Récolte kitchen, House of Senses",
  faq: [
    { question: "Mứt, xốt, siro giữ được bao lâu?", questionEn: "How long do the jams, sauces and syrups keep?", answer: "Chưa mở nắp: giữ nơi khô mát, hạn dùng in trên nhãn từng hũ, từng chai. Sau khi mở: bảo quản ngăn mát tủ lạnh và dùng trong 3–4 tuần, luôn dùng thìa sạch, khô.", answerEn: "Unopened: somewhere cool and dry, with the use-by date printed on every jar and bottle. Once open: keep it in the fridge and eat within 3–4 weeks, always with a clean, dry spoon." },
    { question: "Vì sao mứt không ngọt như mứt ngoài siêu thị?", questionEn: "Why is it less sweet than supermarket jam?", answer: "Chúng tôi dùng ít đường hơn (40–45% thay vì 60–65%) để vị trái cây đi trước. Vì vậy mứt mềm hơn và cần giữ lạnh sau khi mở.", answerEn: "We use less sugar (40–45% instead of 60–65%) so the fruit comes first. That makes the jam softer, and it needs the fridge once opened." },
    { question: "Giao hàng thế nào?", questionEn: "How is it delivered?", answer: "Nội thành TP.HCM giao trong 1–2 ngày, các tỉnh 3–5 ngày. Hũ thủy tinh được bọc chống sốc từng hũ.", answerEn: "Within Ho Chi Minh City in 1–2 days, other provinces in 3–5 days. Every glass jar is wrapped against knocks." },
    { question: "Tôi muốn đặt quà cho công ty?", questionEn: "Can I order gifts for my company?", answer: "Nhắn Zalo hoặc gọi cho chúng tôi số lượng, ngân sách và ngày giao. Chúng tôi nhận khắc tên hộp và in thiệp riêng từ 20 hộp.", answerEn: "Message us on Zalo or call with the number of boxes, your budget and the date. From 20 boxes we engrave names and print your own cards." },
    { question: "Sản phẩm hết hàng thì sao?", questionEn: "What if a jar is sold out?", answer: "Vì nấu theo mùa, một số hũ chỉ có vài tháng mỗi năm. Bạn có thể đặt trước cho mẻ sau ở những sản phẩm có nhãn “Đặt trước”.", answerEn: "We cook by the season, so some jars exist only a few months a year. Products marked “Pre-order” can be reserved from the next batch." },
    { question: "Tôi theo dõi đơn hàng ở đâu?", questionEn: "Where can I follow my order?", answer: "Vào trang Tra cứu đơn, nhập mã đơn (RS-…) và số điện thoại đã dùng khi đặt.", answerEn: "Open Track an order and enter your order number (RS-…) and the phone number you ordered with." },
  ],
  shippingFee: 30000,
  freeShippingFrom: 500000,
  shippingNote: "Giao trong 1–2 ngày ở TP.HCM, 3–5 ngày các tỉnh khác. Hũ được bọc chống sốc.",
  shippingNoteEn: "1–2 days in Ho Chi Minh City, 3–5 days elsewhere. Every jar is wrapped against knocks.",
  // for now Récolte shares Red Bistro's kitchen and address
  pickupAddress: "Red Bistro, 146/6E Võ Thị Sáu, phường Xuân Hòa, TP.HCM",
  cod: true,
  online: { sandbox: true, momo: true, zalopay: true, vnpay: true, card: true },
  metaTitle: "Récolte de Saison · Mứt, xốt và siro theo mùa từ House of Senses",
  metaTitleEn: "Récolte de Saison · Seasonal jams, sauces and syrups by House of Senses",
  metaDescription: "Mứt trái cây, xốt và siro nấu từng mẻ nhỏ từ trái cây Việt đúng mùa, ít đường, không chất bảo quản. Đặt online, giao toàn quốc.",
  metaDescriptionEn: "Small-batch jams, sauces and syrups from Vietnamese fruit in season. Little sugar, no preservatives. Order online, delivered across Vietnam.",
};

// empty: nothing typed in. A tick inside a group counts as empty (it is only the default), but a
// tick on its own (e.g. Cash on delivery turned off) is a choice and is kept.
const isEmpty = (v: unknown, inGroup = false): boolean =>
  v == null || v === "" || (inGroup && typeof v === "boolean") || (Array.isArray(v) && v.length === 0) ||
  (typeof v === "object" && !Array.isArray(v) && !("root" in (v as object)) && Object.values(v as object).every((x) => isEmpty(x, true))) ||
  (typeof v === "object" && v !== null && "root" in (v as object) && !richTextPlain(v).trim());

/** `current` with its empty places filled from `wanted`; rows of a list are filled one by one */
function fillEmpty(current: unknown, wanted: unknown, inGroup = false): { value: unknown; changed: boolean } {
  if (isEmpty(current, inGroup)) return { value: wanted, changed: !isEmpty(wanted, inGroup) };
  if (Array.isArray(current) && Array.isArray(wanted)) {
    let changed = false;
    const value = current.map((row, i) => {
      if (i >= wanted.length) return row;
      const r = fillEmpty(row, wanted[i], true);
      changed ||= r.changed;
      return r.value;
    });
    return { value, changed };
  }
  if (current && wanted && typeof current === "object" && typeof wanted === "object" && !Array.isArray(current) && !("root" in (current as object))) {
    let changed = false;
    const value: Record<string, unknown> = { ...(current as Record<string, unknown>) };
    for (const [k, v] of Object.entries(wanted as Record<string, unknown>)) {
      const r = fillEmpty(value[k], v, true);
      if (r.changed) {
        value[k] = r.value;
        changed = true;
      }
    }
    return { value, changed };
  }
  return { value: current, changed: false };
}

const payload = await getPayload({ config });
const publish = process.env.RECOLTE_PUBLISH === "1";

const catIds: Record<string, string> = {};
for (const c of categories) {
  const found = (await payload.find({ collection: "recolte-categories", where: { slug: { equals: c.slug } }, limit: 1, depth: 0, overrideAccess: true })).docs[0];
  if (!found) {
    catIds[c.slug] = (await payload.create({ collection: "recolte-categories", data: c, overrideAccess: true })).id;
    continue;
  }
  catIds[c.slug] = found.id;
  // an earlier seed put the French name in nameEn: move it to nameFr
  const data: Record<string, unknown> = {};
  if (!found.nameFr && found.nameEn === c.nameFr) Object.assign(data, { nameFr: c.nameFr, nameEn: c.nameEn });
  for (const k of ["nameEn", "nameFr", "introEn"] as const) if (!found[k] && !data[k]) data[k] = c[k];
  if (Object.keys(data).length) await payload.update({ collection: "recolte-categories", id: found.id, data, overrideAccess: true });
}

let added = 0;
let completed = 0;
for (const [i, p] of products.entries()) {
  const { cat, description, descriptionEn, ...rest } = p;
  const data = {
    ...rest,
    category: catIds[cat],
    description: textToLexical(description),
    descriptionEn: textToLexical(descriptionEn),
    season: p.season,
    badges: p.badges ?? [],
    stock: p.stock ?? "in",
    order: (i + 1) * 10,
  };
  const found = (await payload.find({ collection: "recolte-products", where: { slug: { equals: p.slug } }, limit: 1, depth: 0, overrideAccess: true })).docs[0];
  if (!found) {
    await payload.create({ collection: "recolte-products", data: { ...data, published: publish } as never, overrideAccess: true });
    added++;
    continue;
  }
  // already there: only fill what is still empty (the English twins, mostly); never change what an editor wrote
  const fill: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (["season", "badges", "stock", "order", "category", "featured", "price", "comparePrice"].includes(k)) continue;
    if (isEmpty((found as unknown as Record<string, unknown>)[k])) fill[k] = v;
  }
  if (Object.keys(fill).length) {
    await payload.update({ collection: "recolte-products", id: found.id, data: fill as never, overrideAccess: true });
    completed++;
  }
}

const current = (await payload.findGlobal({ slug: "recolte-site", depth: 0, overrideAccess: true })) as unknown as Record<string, unknown>;
const fill: Record<string, unknown> = {};
for (const [k, v] of Object.entries(site)) {
  const r = fillEmpty(current[k], v);
  if (r.changed || (k === "shippingFee" && current[k] == null)) fill[k] = r.value;
}
if (Object.keys(fill).length) await payload.updateGlobal({ slug: "recolte-site", data: fill as never, overrideAccess: true });

payload.logger.info(
  `Récolte: ${categories.length} categories ready, ${added} products added${publish ? " (published)" : " (as drafts)"}, ${completed} products completed, ${Object.keys(fill).length} site fields filled.`,
);
process.exit(0);
