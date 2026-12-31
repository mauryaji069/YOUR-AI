import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractSvgLayers,
  extractSvgTextNodes,
  moveSvgLayer,
  recolorSvgLayer,
  STARTER_LAYERED_SVG,
  toggleSvgLayerVisibility,
  updateSvgTextNode,
} from './svgLayers';

test('extractSvgLayers finds all top-level semantic groups', () => {
  const layers = extractSvgLayers(STARTER_LAYERED_SVG);
  assert.equal(layers.length, 6);
  assert.equal(layers[0].id, 'layer-background');
  assert.equal(layers[5].name, 'Labels and Copy');
  assert.equal(layers.every((l) => l.visible), true);
});

test('toggleSvgLayerVisibility hides and restores a group cleanly', () => {
  const hidden = toggleSvgLayerVisibility(STARTER_LAYERED_SVG, 'layer-grid');
  const layersAfterHide = extractSvgLayers(hidden);
  assert.equal(layersAfterHide.find((l) => l.id === 'layer-grid')?.visible, false);

  const restored = toggleSvgLayerVisibility(hidden, 'layer-grid');
  const layersAfterShow = extractSvgLayers(restored);
  assert.equal(layersAfterShow.find((l) => l.id === 'layer-grid')?.visible, true);
});

test('moveSvgLayer reorders layers up and down', () => {
  const movedUp = moveSvgLayer(STARTER_LAYERED_SVG, 'layer-grid', 'up');
  const layersUp = extractSvgLayers(movedUp);
  assert.equal(layersUp[1].id, 'layer-nodes');
  assert.equal(layersUp[2].id, 'layer-grid');

  const movedBack = moveSvgLayer(movedUp, 'layer-grid', 'down');
  const layersBack = extractSvgLayers(movedBack);
  assert.equal(layersBack[1].id, 'layer-grid');
});

test('extractSvgTextNodes and updateSvgTextNode safely update copy', () => {
  const nodes = extractSvgTextNodes(STARTER_LAYERED_SVG);
  assert.ok(nodes.length >= 6);
  assert.equal(nodes[0].text, 'Your AI Processing Pipeline');

  const updated = updateSvgTextNode(STARTER_LAYERED_SVG, 0, 'Custom <Title> & Copy');
  const updatedNodes = extractSvgTextNodes(updated);
  assert.equal(updatedNodes[0].text, 'Custom &lt;Title&gt; &amp; Copy');
});

test('recolorSvgLayer updates fills inside only the targeted group', () => {
  const recolored = recolorSvgLayer(STARTER_LAYERED_SVG, 'layer-accents', '#22C55E', 'fill');
  assert.ok(recolored.includes('fill="#22C55E"'));
  // Ensure background layer was untouched
  assert.ok(recolored.includes('fill="#0B1020"'));
  // Ensure invalid hex is ignored
  assert.equal(recolorSvgLayer(STARTER_LAYERED_SVG, 'layer-accents', 'red;script', 'fill'), STARTER_LAYERED_SVG);
});
