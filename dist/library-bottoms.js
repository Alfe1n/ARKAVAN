// Concept pattern measurements in centimetres, graded from the sample in size M.
function bottomSizeChart(waist, hip, thigh, inseam, length, legStep = 2) {
  return Object.fromEntries(['S','M','L','XL'].map((size, index) => {
    const step = index - 1;
    return [size, {waist:waist + 6*step, hip:hip + 6*step, thigh:thigh + 3*step,
      inseam:inseam + legStep*step, length:length + legStep*step}];
  }));
}

const libraryBottoms = [
  {key:'wide-trousers',name:'Form Wide Trousers',material:'Twill drape',price:469000,
    description:'Celana berlipit dengan garis setrika memanjang dan bukaan kaki lebar yang jatuh lurus.',
    colors:['Charcoal','Stone Beige','Midnight Navy'],chart:bottomSizeChart(78,108,66,74,101),
    thickness:.22,tags:['Wide leg','Lipit depan','Saku paspoal']},
  {key:'baggy-denim',name:'Archive Baggy Denim',material:'Denim katun 12 oz',price:499000,
    description:'Denim bervolume dengan saku koin, yoke belakang, dan saku tempel berujung lancip.',
    colors:['Midnight Navy','Washed Black','Urban Grey'],chart:bottomSizeChart(80,112,70,76,104),
    thickness:.32,tags:['Baggy fit','Five-pocket','Jahitan ganda']},
  {key:'jogger',name:'Core Jogger',material:'French terry',price:369000,
    description:'Celana santai dengan pinggang bertali, bagian paha lapang, dan manset elastis di pergelangan.',
    colors:['Urban Grey','Washed Black','Military Olive'],chart:bottomSizeChart(76,104,64,72,98),
    thickness:.36,tags:['Tapered leg','Manset elastis','Pinggang serut']},
  {key:'chino',name:'Studio Chino',material:'Cotton chino twill',price:419000,
    description:'Chino meruncing dengan saku miring, kelim lipat, dan garis kaki yang rapi.',
    colors:['Desert Sand','Earth Brown','Midnight Navy'],chart:bottomSizeChart(78,100,60,73,99),
    thickness:.21,tags:['Tapered fit','Kelim lipat','Saku miring']},
  {key:'parachute',name:'Aero Parachute Pants',material:'Nylon ripstop',price:479000,
    description:'Celana nilon bervolume dengan panel lutut melengkung dan ujung kaki yang mengerut.',
    colors:['Military Olive','Charcoal','Stone Beige'],chart:bottomSizeChart(78,112,70,74,102),
    thickness:.15,tags:['Balloon leg','Panel lutut','Ripstop']},
  {key:'cargo-shorts',name:'Terrain Cargo Shorts',material:'Cotton ripstop',price:359000,
    description:'Celana pendek mendekati lutut dengan saku kargo berlipat dan penutup saku lebar.',
    colors:['Military Olive','Desert Sand','Washed Black'],chart:bottomSizeChart(78,106,66,26,53,1),
    shortsRatio:.34,thickness:.26,tags:['Knee length','Saku kargo','Box pleat']},
  {key:'sweatshorts',name:'Core Sweatshorts',material:'Loopback jersey',price:299000,
    description:'Celana pendek berbahan jersey dengan tali pinggang, saku samping, dan belahan kecil pada kelim.',
    colors:['Bone White','Urban Grey','Muted Burgundy'],chart:bottomSizeChart(76,104,64,19,46,1),
    shortsRatio:.25,thickness:.32,tags:['Mid-thigh','Pinggang elastis','Kelim melengkung']}
];
