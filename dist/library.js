// One registry entry owns a physical design. The cart stores a colour SKU and size.
const palette = {
  'Washed Black':'#42423e','Bone White':'#eae6da',Charcoal:'#515254','Urban Grey':'#858581',
  'Military Olive':'#677052','Desert Sand':'#b9a383','Stone Beige':'#c7bdaa','Midnight Navy':'#374152',
  'Earth Brown':'#755c4c','Muted Burgundy':'#824852',Sand:'#ada189'
};
const legacyColors = {
  tee:['Washed Black','Bone White','Charcoal'],hoodie:['Military Olive','Urban Grey','Washed Black'],
  jacket:['Charcoal','Military Olive','Desert Sand'],cargo:['Washed Black','Military Olive','Stone Beige'],cap:['Sand']
};
const collections = {
  'Urban Utility':['jacket','cargo','utility-shirt','vest','windbreaker','bomber','parachute','cargo-shorts'],
  'Modern Minimalist':['polo','henley','tank','cardigan','wide-trousers','chino','longsleeve']
};
const newArrivals = new Set(['graphic','polo','vest','bomber','baggy-denim','sweatshorts']);
const featuredDesigns = new Set(['tee','jacket','cargo','polo','cardigan','wide-trousers']);
const slotFor = {top:'baseTop',bottom:'bottom',outerwear:'outerwear',cap:'accessory'};
function buildCatalog(legacyProducts) {
  const slug = value => value.toLowerCase().replaceAll(' ','-');
  for (const [baseKey, designs] of [['tee',libraryTops],['jacket',libraryOuter],['cargo',libraryBottoms]]) {
    const base = garmentRegistry[baseKey];
    for (const design of designs) {
      garmentRegistry[design.key] = {...design, category:base.category,fitType:base.fitType,asset:design.key+'.glb',
        material:{name:design.material,roughness:design.roughness ?? base.material.roughness},
        landmarks:design.landmarks ?? base.landmarks,collision:design.collision ?? base.collision,ids:[]};
    }
  }
  const variants = [];
  for (const entry of Object.values(garmentRegistry)) {
    const colors = entry.colors ?? legacyColors[entry.key];
    const established = legacyProducts.find(p => entry.ids.includes(p.id));
    entry.collection = Object.keys(collections).find(c => collections[c].includes(entry.key)) ?? 'Everyday Essentials';
    entry.layerSlot = slotFor[entry.fitType];
    entry.compatibleLayers = Object.values(slotFor).filter(slot=>slot!==entry.layerSlot);
    entry.attachmentPoints = [...entry.landmarks];
    entry.bodyCoverage = [...entry.collision.zones];
    entry.collisionProfile = {...entry.collision};
    entry.garmentThickness = entry.thickness ?? (entry.fitType==='outerwear' ? .32 : .18);
    entry.innerLayerClearance = entry.fitType==='outerwear' ? 1.2 : 0;
    entry.sizingPolicy = entry.key==='tank' ? 'tank' : entry.fitType;
    entry.garmentEase = easeTargets[entry.sizingPolicy] ?? {head:[0,8]};
    entry.garmentDimensions = entry.chart;
    entry.supportedBodyProfiles = fitRanges;
    const ids = colors.map((color,index)=>{
      const id = entry.ids[index] ?? entry.key+'-'+slug(color);
      const legacy = legacyProducts.find(p=>p.id===id);
      const img = entry.key==='cap' ? established.img : 'catalog/'+entry.key+'-'+slug(color)+'.webp';
      const tags = entry.tags ?? established.features.slice(0,2);
      const variant = {...established,...legacy,id,sku:id,design:entry.key,collection:entry.collection,
        old:legacy?.old,name:entry.name,category:entry.category,material:entry.material.name,price:entry.price ?? established.price,
        color,hex:palette[color],img,desc:entry.description ?? (established.name+' dalam '+color+' dengan material '+established.material+'.'),
        sizes:Object.keys(entry.chart),label:newArrivals.has(entry.key)?'NEW':(established?.label ?? entry.collection.toUpperCase()),
        features:tags,styleTags:tags,stockDemo:10,asset:entry.asset,fittingProfile:entry.key,layerSlot:entry.layerSlot};
      if (!variant.hex) throw new Error('Warna belum terdaftar '+color);
      if (index===0) entry.image=img;
      variants.push(variant);
      return id;
    });
    entry.ids=ids;
  }
  Object.freeze(garmentRegistry);
  return variants;
}
