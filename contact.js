(() => {
  const contact = document.getElementById('contact-wechat');
  if (!contact) return;

  const id = contact.querySelector('[data-wechat-id]');
  const button = contact.querySelector('[data-copy-wechat]');
  const feedback = contact.querySelector('[role="status"]');
  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(id.textContent.trim());
    } catch {
      const range = document.createRange();
      range.selectNodeContents(id);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      if (!document.execCommand('copy')) {
        feedback.textContent = '请手动复制上方微信号';
        return;
      }
      selection.removeAllRanges();
    }
    feedback.textContent = '微信号已复制';
  });
})();
