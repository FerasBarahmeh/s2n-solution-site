// Real Hesbatuk screens used by the scenes. Nothing here is mocked: every image is a
// screenshot of the Hesbatuk product with its demo data.
//   - "card" sources are cut out of the approved Hesbatuk marketing cards
//     (src/assets/projects/hesbatuk/*.png, 2400×1254): coordinates sit just inside each
//     window so the card's own corners and background are left out.
//   - "file" sources in sources/hesbatuk/ are full-screen captures (1536×864, portrait
//     1080×1560) copied from the Hesbatuk promo project (HesbatukCloud/promo/shots).
// Templates use them as {{IMG:<id>}}.
export const SCREENS = {
  // Retail POS with a filled cart and tax lines (from the "Meet Hesbatuk" card).
  pos: { file: 'src/assets/projects/hesbatuk/hesbatuk-overview-en.png', crop: { left: 1136, top: 338, width: 1174, height: 616 } },
  // Shifts with X and Z reports (Business portal › Cash › Shifts).
  shifts: { file: 'tools/image-gen/sources/hesbatuk/shift-close.png' },
  // Stock levels per branch (Business portal › Inventory › Stock levels).
  stock: { file: 'tools/image-gen/sources/hesbatuk/stock-levels.png' },
  // Restaurant delivery board (Restaurant POS › Delivery board).
  delivery: { file: 'tools/image-gen/sources/hesbatuk/delivery-board.png' },
  // "Invoice issued" payment dialog on the till, cut from the portrait capture.
  paid: { file: 'tools/image-gen/sources/hesbatuk/pos-paid-portrait.png', crop: { left: 26, top: 382, width: 1028, height: 796 } },
  // Signed updates with backup / rollback (from the "Updates" card; the overlapping
  // "Automatic install" pop-up below is left out).
  updates: { file: 'src/assets/projects/hesbatuk/hesbatuk-updates-en.png', crop: { left: 1064, top: 222, width: 1286, height: 450 } },
};

// Blur boxes per screen, in pixels of the (cropped) screen, for anything personal:
// phone numbers, e-mails, tax numbers. None of the screens above shows one (checked by
// eye); add a { left, top, width, height } box here if a new screen does.
export const BLUR = {};
