// ?lang=en|ar: sets lang/dir and points every img[data-shot] at raw/<lang>-<shot>.png (real AssetFlow screenshots).
const lang = new URLSearchParams(location.search).get('lang') === 'ar' ? 'ar' : 'en';
document.documentElement.lang = lang;
document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
for (const img of document.querySelectorAll('img[data-shot]')) img.src = `raw/${lang}-${img.dataset.shot}.png`;
for (const el of document.querySelectorAll('[data-en]')) el.textContent = el.dataset[lang];
