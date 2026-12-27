async function startGallery() {
    const version = document.querySelector('meta[name="overlay-version"]').content;
    const response = await fetch('./instagram/albums.json?v=' + version, {
        cache: 'no-store', signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error('Photo catalog unavailable');
    const albums = await response.json();
    const gallery = document.querySelector('#gallery');
    const meta = document.querySelector('#meta');
    const post = document.querySelector('#post');
    const caption = document.querySelector('#caption');
    const counter = document.querySelector('#counter');
    const progress = document.querySelector('#progress span');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const buttons = albums.map(({ city }, i) => {
        const button = document.createElement('button');
        button.title = city || 'Публикация ' + (i + 1);
        button.onclick = () => show(i, 0);
        meta.querySelector('nav').append(button);
        return button;
    });

    let album = 0, index = 0, request = 0, timer, paused = false;

    function startSlide() {
        timer?.cancel();
        timer = progress.animate(
            [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
            { duration: 6000, fill: 'forwards', easing: reduced.matches ? 'steps(6)' : 'linear' }
        );
        timer.onfinish = () => move(1);
        if (paused) timer.pause();
    }

    function updateCounter() {
        counter.textContent = (index + 1) + ' / ' + albums[album].photos.length + (paused ? '   ПАУЗА' : '');
    }

    function move(step) {
        const length = albums[album].photos.length;
        if (index + step >= length) return show((album + 1) % albums.length, 0);
        if (index + step < 0) {
            const previous = (album + albums.length - 1) % albums.length;
            return show(previous, albums[previous].photos.length - 1);
        }
        return show(album, index + step);
    }

    async function show(a, n, attempts = 0) {
        if (timer) timer.onfinish = null;
        const serial = ++request;
        const item = albums[a];
        const frame = item.photos[n];
        const image = new Image();
        image.alt = item.city || 'Фото из Instagram';
        image.src = './instagram/' + frame.file;
        try {
            await image.decode();
        } catch {
            if (serial !== request) return;
            if (attempts >= albums.length) {
                setTimeout(() => {
                    if (serial === request) show(a, n);
                }, 30000);
                return;
            }
            return show((a + 1) % albums.length, 0, attempts + 1);
        }
        if (serial !== request) return;
        const last = gallery.querySelector('img:last-child');
        gallery.append(image);
        if (last && !reduced.matches) {
            image.animate([{ opacity: 0 }, { opacity: 1 }], 550).finished.then(() => last.remove());
        } else last?.remove();

        if (!last || album !== a) {
            meta.hidden = false;
            post.querySelector('b').textContent = item.city?.trim() || '';
            caption.textContent = item.caption;
            caption.scrollTop = 0;
            buttons.forEach((button, i) => button.classList.toggle('active', i === a));
        }
        album = a;
        index = n;
        post.href = 'https://www.instagram.com/p/' + item.code + '/?img_index=' + frame.position;
        updateCounter();
        // Spread longer captions over the photos in their album.
        const overflow = caption.scrollHeight - caption.clientHeight;
        caption.scrollTo({ top: overflow * n / Math.max(1, item.photos.length - 1),
            behavior: reduced.matches ? 'instant' : 'smooth' });
        startSlide();
    }

    gallery.onclick = () => move(1);
    document.addEventListener('keydown', event => {
        if (event.key === 'ArrowRight') move(1);
        if (event.key === 'ArrowLeft') move(-1);
        if (event.code === 'Space') {
            event.preventDefault();
            paused = !paused;
            updateCounter();
            if (paused) timer?.pause();
            else timer?.play();
        }
    });
    await show(0, 0);
}

function loadGallery() {
    startGallery().catch(() => setTimeout(loadGallery, 30000));
}
loadGallery();
