// What stands on the water for each project. Screens are real product screenshots, never redrawn.
// x: across, z: towards the viewer, turn: degrees; x and turn are mirrored for the Arabic page.
const assetflow = 'design/visuals/assetflow/raw';
const hesbatuk = 'tools/image-gen/sources/hesbatuk';

const hesbatukScene = [
  { type: 'laptop', screen: `${hesbatuk}/stock-levels.png`, ratio: 1536 / 864, w: 930, x: -350, z: -420, turn: 10 },
  {
    type: 'terminal', w: 1000, x: 215, z: 60, turn: -13,
    screen: 'src/assets/projects/hesbatuk/hesbatuk-screen-pos.webp',
    crop: { of: [2400, 1254], x: 303, y: 157, w: 1793, h: 938 },
    // The payment window is part of the screenshot: it stays over the corner it covers there.
    panel: { screen: `${hesbatuk}/pos-paid-portrait.png`, of: [1080, 1560], crop: { x: 25, y: 381, w: 1030, h: 799 }, w: 560, out: 100, down: 90 },
  },
];

export const SCENES = {
  'assetflow-stage': (locale) => ({ scale: 1, items: [
    { type: 'laptop', screen: `${assetflow}/${locale}-dashboard.png`, ratio: 1.6, w: 1190, x: -125, z: -170, turn: -11 },
    { type: 'phone', screen: `${assetflow}/${locale}-m-dashboard.png`, w: 310, x: 640, z: 230, turn: -9 },
  ] }),
  'hesbatuk-stage': () => ({ scale: 1.13, items: hesbatukScene }),
};
