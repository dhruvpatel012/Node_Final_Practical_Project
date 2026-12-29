(function () {
  // 1. Mobile hamburger menu toggle
  const navToggle = document.getElementById('navToggle');
  const navMenu = document.getElementById('navMenu');

  if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => {
      const isOpen = navMenu.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(isOpen));
    });

    document.addEventListener('click', (event) => {
      if (!navMenu.classList.contains('is-open')) return;
      if (!navMenu.contains(event.target) && !navToggle.contains(event.target)) {
        navMenu.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // 2. Fallback placeholder for broken product images
  function showMediaPlaceholder(img) {
    const wrapper = img.closest('.product-media');
    if (wrapper) {
      wrapper.classList.add('is-placeholder');
      const placeholder = wrapper.querySelector('.media-placeholder');
      if (placeholder) placeholder.setAttribute('aria-hidden', 'false');
    }
  }

  document.querySelectorAll('img[data-product-image]').forEach((img) => {
    img.addEventListener('error', () => showMediaPlaceholder(img));
    if (img.complete && img.naturalWidth === 0) {
      showMediaPlaceholder(img);
    }
  });

  // 3. Live image URL preview on the product form
  const imageInput = document.getElementById('imageUrl');
  const previewBox = document.getElementById('imagePreviewBox');
  const previewImg = document.getElementById('imagePreviewImg');

  if (imageInput && previewBox && previewImg) {
    const syncPreview = () => {
      const url = imageInput.value.trim();
      if (!url) {
        previewBox.classList.add('is-placeholder');
        previewImg.removeAttribute('src');
        return;
      }
      previewBox.classList.remove('is-placeholder');
      previewImg.src = url;
    };

    previewImg.addEventListener('error', () => {
      previewBox.classList.add('is-placeholder');
    });

    previewImg.addEventListener('load', () => {
      if (previewImg.naturalWidth > 0) {
        previewBox.classList.remove('is-placeholder');
      }
    });

    imageInput.addEventListener('input', syncPreview);
    if (previewImg.getAttribute('src') && previewImg.complete && previewImg.naturalWidth === 0) {
      previewBox.classList.add('is-placeholder');
    }
  }

  // 4. Dismissible success/status alerts
  document.querySelectorAll('[data-dismiss-alert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const alert = btn.closest('.alert');
      if (alert) alert.remove();
    });
  });

  // 5. Custom delete confirmation modal for forms with data-confirm
  const modal = document.getElementById('confirmModal');
  const modalTitle = document.getElementById('confirmTitle');
  const modalMessage = document.getElementById('confirmMessage');
  const btnCancel = document.getElementById('confirmCancel');
  const btnAccept = document.getElementById('confirmAccept');
  let pendingForm = null;

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    pendingForm = null;
  }

  if (modal && btnCancel && btnAccept) {
    document.querySelectorAll('form[data-confirm]').forEach((form) => {
      form.addEventListener('submit', (event) => {
        if (form.dataset.confirmed === 'true') {
          return;
        }
        event.preventDefault();
        pendingForm = form;
        modalTitle.textContent = form.dataset.confirmTitle || 'Confirm deletion';
        modalMessage.textContent =
          form.dataset.confirm || 'Are you sure you want to continue?';
        modal.hidden = false;
        btnCancel.focus();
      });
    });

    btnCancel.addEventListener('click', closeModal);

    btnAccept.addEventListener('click', () => {
      if (!pendingForm) return;
      const formToSubmit = pendingForm;
      formToSubmit.dataset.confirmed = 'true';
      closeModal();
      formToSubmit.submit();
    });

    modal.addEventListener('click', (event) => {
      if (event.target === modal) {
        closeModal();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !modal.hidden) {
        closeModal();
      }
    });
  }
})();
