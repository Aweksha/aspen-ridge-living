// Collapsible primary navigation for narrow screens.
// Without JavaScript the navigation stays visible as a plain list.

const header = document.querySelector('.site-header');
const toggle = header?.querySelector('.nav-toggle');
const nav = header?.querySelector('#primary-nav');

if (header && toggle && nav) {
    const narrow = window.matchMedia('(max-width: 768px)');

    header.classList.add('has-nav-toggle');

    const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';

    function setOpen(open, focusToggle = false) {
        toggle.setAttribute('aria-expanded', String(open));
        header.classList.toggle('is-nav-open', open);

        if (focusToggle) toggle.focus();
    }

    toggle.addEventListener('click', () => setOpen(!isOpen()));

    nav.addEventListener('click', event => {
        if (event.target.closest('a')) setOpen(false);
    });

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && isOpen()) setOpen(false, true);
    });

    narrow.addEventListener('change', () => setOpen(false));
}
