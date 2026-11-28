// Finished garment dimensions (cm). Sleeve is measured from the shoulder seam.
const libraryOuter = (() => {
  function chart(chest, shoulder, length, sleeve) {
    return Object.fromEntries(['S', 'M', 'L', 'XL'].map((size, index) => {
      const step = index - 1;
      return [size, {
        chest: chest + step * 4,
        shoulder: shoulder + step * 2,
        length: length + step * 2,
        sleeve: sleeve === 0 ? 0 : sleeve + step
      }];
    }));
  }
  return [
    {
      key: 'zip-hoodie', name: 'District Zip Hoodie', material: 'Brushed cotton fleece',
      roughness: 0.96, landmarks: ['neck', 'hood', 'shoulder', 'elbow', 'wrist', 'zip', 'hem'],
      collision: {zones: ['head', 'torso', 'arms'], clearanceCm: 0.8},
      description: 'Hoodie fleece dengan ritsleting penuh, tudung berlapis, dan dua saku depan. Manset menahan volume lengan di pergelangan.',
      price: 549000, colors: ['Washed Black', 'Urban Grey', 'Military Olive'],
      chart: chart(122, 54, 70, 60), thickness: 0.52,
      tags: ['Relaxed fit', 'Split kangaroo pocket', 'Full zip']
    },
    {
      key: 'bomber', name: 'Aero Bomber', material: 'Nylon satin',
      roughness: 0.43, landmarks: ['collar', 'shoulder', 'elbow', 'wrist', 'waistband'],
      collision: {zones: ['torso', 'arms'], clearanceCm: 0.75},
      description: 'Bomber berpotongan pendek dengan volume pada lengan, kerah rendah, dan saku serong. Ban pinggang rib membentuk siluet yang membulat.',
      price: 679000, colors: ['Military Olive', 'Midnight Navy', 'Washed Black'],
      chart: chart(126, 52, 64, 62), thickness: 0.56,
      tags: ['Blouson fit', 'Ribbed cuffs', 'Low stand collar']
    },
    {
      key: 'denim-jacket', name: 'Archive Denim Jacket', material: 'Cotton denim twill',
      roughness: 0.88, landmarks: ['collar', 'shoulder', 'elbow', 'wrist', 'placket', 'hem'],
      collision: {zones: ['torso', 'arms'], clearanceCm: 0.6},
      description: 'Jaket denim berkerah lipat dengan panel dada bersudut, dua saku bertutup, dan deretan kancing logam.',
      price: 649000, colors: ['Midnight Navy', 'Washed Black', 'Stone Beige'],
      chart: chart(114, 48, 66, 61), thickness: 0.36,
      tags: ['Boxy fit', 'Metal buttons', 'Flap chest pockets']
    },
    {
      key: 'windbreaker', name: 'Storm Windbreaker', material: 'Nylon ripstop',
      roughness: 0.53, landmarks: ['collar', 'shoulder', 'elbow', 'wrist', 'yoke', 'hem'],
      collision: {zones: ['torso', 'arms'], clearanceCm: 0.55},
      description: 'Pullover ripstop ringan dengan kerah tinggi dan bukaan setengah ritsleting. Panel dada menyudut dan kelim belakang turun mengikuti gerak.',
      price: 579000, colors: ['Urban Grey', 'Midnight Navy', 'Desert Sand'],
      chart: chart(124, 53, 72, 61), thickness: 0.18,
      tags: ['Relaxed fit', 'Half zip', 'Storm yoke']
    },
    {
      key: 'cardigan', name: 'Studio Cardigan', material: 'Cotton rib knit',
      roughness: 0.95, landmarks: ['neck', 'shoulder', 'elbow', 'wrist', 'placket', 'hem'],
      collision: {zones: ['torso', 'arms'], clearanceCm: 0.65},
      description: 'Kardigan rajut berleher V dengan bahu jatuh, empat kancing, dan saku tempel rendah pada kedua sisi.',
      price: 489000, colors: ['Earth Brown', 'Bone White', 'Charcoal'],
      chart: chart(116, 50, 73, 59), thickness: 0.44,
      tags: ['Relaxed fit', 'V-neck', 'Patch pockets']
    },
    {
      key: 'vest', name: 'Modular Utility Vest', material: 'Cotton duck canvas',
      roughness: 0.9, landmarks: ['collar', 'shoulder', 'armhole', 'zip', 'hem'],
      collision: {zones: ['torso'], clearanceCm: 0.6},
      description: 'Rompi utilitas tanpa lengan dengan lubang lengan berbis, saku berlapis, dan pita webbing horizontal pada bagian depan.',
      price: 459000, colors: ['Desert Sand', 'Military Olive', 'Charcoal'],
      chart: chart(118, 44, 65, 0), thickness: 0.38,
      tags: ['Sleeveless', 'Utility pockets', 'Webbing detail']
    }
  ];
})();
