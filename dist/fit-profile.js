// Concept chart: flat chest width and shoulder-to-hem length, in centimetres.
const teeChart = [
  {size:'S', width:52, length:67}, {size:'M', width:55, length:69},
  {size:'L', width:58, length:71}, {size:'XL', width:61, length:73}
];
const fitEase = {Regular:10, Relaxed:17, Oversized:24};
function estimateProfile(height, weight, measuredChest, measuredWaist, measuredShoulder) {
  // Concept mannequin calibrated at 175 cm / 65 kg. Not anthropometric measurements.
  const volume = Math.sqrt(weight / 65 * 175 / height);
  return {
    height, weight,
    chest: measuredChest ?? 94 * (0.65 + 0.35 * volume),
    waist: measuredWaist ?? 80 * (0.22 + 0.78 * volume),
    shoulder: measuredShoulder ?? 43 * (0.68 + 0.32 * height / 175) * (0.86 + 0.14 * volume)
  };
}
function recommendTee(chest, preference) {
  const target = fitEase[preference];
  const options = teeChart.map(row => ({...row, ease:2 * row.width - chest}))
    .sort((a,b) => Math.abs(a.ease - target) - Math.abs(b.ease - target));
  return {best:options[0], alternative:options[1], outside:Math.abs(options[0].ease - target) > 6};
}
