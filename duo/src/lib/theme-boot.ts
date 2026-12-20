// Kept outside the "use client" theme module so the server layout can inline it.
const KEY = "duo:theme";

/** Inline, render-blocking snippet for <head>: sets the class before first paint (no white flash). */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=localStorage.getItem('${KEY}');var d=p==='dark'||(p!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;
