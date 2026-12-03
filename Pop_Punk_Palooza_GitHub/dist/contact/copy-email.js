const email = document.getElementById('contact-email');
const button = document.getElementById('copy-email');
const status = document.getElementById('copy-status');

button.classList.add('copy-email');
button.hidden = false;
button.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(email.textContent.trim());
    status.textContent = 'Email address copied.';
  } catch {
    status.textContent = 'Select and copy the email address above.';
  }
});
