(() => {
  const dialog = document.getElementById('preview');
  const frame = dialog.querySelector('iframe');
  document.querySelectorAll('#hindi-songs button').forEach(button => {
    button.addEventListener('click', () => {
      document.getElementById('audio').pause();
      const path = '/in/album/' + button.dataset.song;
      document.getElementById('song-name').textContent = button.firstChild.textContent;
      dialog.querySelector('a').href = 'https://music.apple.com' + path;
      frame.src = 'https://embed.music.apple.com' + path;
      dialog.showModal();
    });
  });
  dialog.addEventListener('close', () => frame.removeAttribute('src'));
})();
