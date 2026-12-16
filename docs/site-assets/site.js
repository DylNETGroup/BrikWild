// Keep real gameplay screenshots labelled honestly if the external host is unavailable.
for (const image of document.querySelectorAll('.gameplay-image')) {
  const fallback = () => {
    if (!image.isConnected) return;
    const box = document.createElement('div'); box.className = 'image-unavailable';
    const link = document.createElement('a'); link.href = image.src; link.textContent = 'Open screenshot: ' + image.alt;
    box.append(link); image.replaceWith(box);
  };
  image.addEventListener('error', fallback, {once:true});
  if (image.complete && !image.naturalWidth) fallback();
}
