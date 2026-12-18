// Floating header: collapsible menu on narrow screens, a condensed pill
// after the first screenful, and an indicator for the section in view.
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

    // Condense once the page has scrolled a little. The header keeps a fixed
    // height, so this changes only the pill, never the page layout.
    let ticking = false;

    function updateCondensed() {
        ticking = false;
        header.classList.toggle('is-condensed', window.scrollY > 48);
    }

    window.addEventListener('scroll', () => {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(updateCondensed);
        }
    }, { passive: true });

    updateCondensed();

    trackSections(nav);
}

/**
 * Mark the link for the section in view with aria-current and move the
 * indicator dot under it. Only runs on the page that has the sections.
 */
function trackSections(navigation) {
    const indicator = navigation.querySelector('.nav-indicator');
    const links = [...navigation.querySelectorAll('a[data-section]')];

    const sections = links
        .map(link => document.getElementById(link.dataset.section))
        .filter(Boolean);

    if (!sections.length || !('IntersectionObserver' in window)) return;

    const visible = new Map();
    let current = null;

    function moveIndicator(link) {
        if (!indicator || !link) return;

        const x = link.offsetLeft + link.offsetWidth / 2 - indicator.offsetWidth / 2;
        const first = !indicator.classList.contains('is-visible');

        // The first placement appears in place; later ones glide.
        if (first) indicator.style.transition = 'none';
        indicator.style.setProperty('--indicator-x', `${x}px`);

        if (first) {
            indicator.getBoundingClientRect();
            indicator.style.transition = '';
        }

        indicator.classList.add('is-visible');
    }

    function setCurrent(id) {
        if (id === current) return;
        current = id;

        links.forEach(link => {
            if (link.dataset.section === id) {
                link.setAttribute('aria-current', 'true');
                moveIndicator(link);
            } else {
                link.removeAttribute('aria-current');
            }
        });
    }

    // A section counts as current when it crosses a line just below the
    // header; the topmost such section wins.
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => visible.set(entry.target.id, entry.isIntersecting));

        const active = sections.find(section => visible.get(section.id));
        if (active) setCurrent(active.id);
    }, { rootMargin: '-35% 0px -60% 0px' });

    sections.forEach(section => observer.observe(section));

    // Link widths change when fonts load or the window resizes.
    window.addEventListener('resize', () => {
        moveIndicator(links.find(link => link.dataset.section === current));
    });
    document.fonts?.ready.then(() => {
        moveIndicator(links.find(link => link.dataset.section === current));
    });
}
