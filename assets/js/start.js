/*
  Runs before the page is drawn. The page starts with still pictures (class no-gl in index.html) and
  stays so without scripts. Once the other scripts have had their turn: if one is missing or broke,
  the pictures come back.
*/
document.documentElement.className = 'js';
document.addEventListener('DOMContentLoaded', () => {
  const page = document.documentElement.classList;
  if (!window.PAGE) page.remove('js');
  if (!window.SCENE) {
    page.remove('gl');
    page.add('no-gl');
  }
});
