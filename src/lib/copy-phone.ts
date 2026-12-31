// A computer cannot place a call, so there a click on a phone number copies it.
// Phones and tablets keep the tel: link and open the dialer.
const mouse = matchMedia('(hover: hover) and (pointer: fine)');
const live = document.getElementById('copy-status');

for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-copy]')) {
  const label = link.textContent ?? '';
  const number = link.dataset.copy ?? label;
  let timer: number | undefined;
  if (mouse.matches) link.title = 'Click to copy';

  link.addEventListener('click', async (e) => {
    if (!mouse.matches) return;
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(number);
    } catch {
      location.href = link.href; // clipboard blocked: fall back to the call link
      return;
    }
    link.style.minWidth = `${link.offsetWidth}px`; // keep the button from changing size
    link.textContent = 'Copied';
    if (live) live.textContent = `Copied ${number}`;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      link.textContent = label;
      link.style.minWidth = '';
      if (live) live.textContent = '';
    }, 1800);
  });
}
