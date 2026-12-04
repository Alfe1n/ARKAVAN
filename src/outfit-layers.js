import { Group } from 'three';

// Physical garments share the mannequin's local metre coordinates (+Y up, +Z forward).
export class OutfitLayers extends Group {
  constructor() {
    super();
    this.slots = new Map();
  }
  attachGarment(entry, model) {
    if (this.slots.has(entry.layerSlot)) throw new Error('Garment slot is already occupied: '+entry.layerSlot);
    if (model.parent instanceof OutfitLayers) throw new Error('Garment is already attached to an outfit');
    for (const {entry:other} of this.slots.values()) {
      if (!entry.compatibleLayers.includes(other.layerSlot) || !other.compatibleLayers.includes(entry.layerSlot)) {
        throw new Error('Incompatible garment layers: '+entry.layerSlot+' / '+other.layerSlot);
      }
    }
    this.slots.set(entry.layerSlot,{entry,model});
    this.add(model);
  }
  detachGarment(slot) {
    const item=this.slots.get(slot);
    if (!item) return;
    this.remove(item.model);
    this.slots.delete(slot);
    // The caller now owns the detached model and decides when to release its resources.
    return item.model;
  }
}
export function gradeRatios(entry,size) {
  const base=entry.chart.M;
  const row=entry.chart[size];
  if (!row || !base) return [1,1,1];
  const girth=entry.fitType==='bottom'?'hip':'chest';
  const width=row[girth]/base[girth];
  return [width,row.length/base.length,width];
}
