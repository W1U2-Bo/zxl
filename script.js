// 开封木版年画网站 - 交互脚本
(function() {
    'use strict';

    // ============ 导航栏交互 ============
    const nav = document.querySelector('nav');
    const navToggle = document.getElementById('navToggle');
    const navMenu = document.querySelector('.nav-menu');

    if (nav) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 50) {
                nav.classList.add('scrolled');
            } else {
                nav.classList.remove('scrolled');
            }
        });
    }

    if (navToggle && navMenu) {
        navToggle.addEventListener('click', () => {
            navMenu.classList.toggle('open');
        });

        // 点击菜单项后关闭移动菜单
        navMenu.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                navMenu.classList.remove('open');
            });
        });
    }

    // ============ 顶部滚动进度条 ============
    const progressBar = document.createElement('div');
    progressBar.className = 'scroll-progress';
    progressBar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(progressBar);

    function updateScrollProgress() {
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const scrolled = docHeight > 0 ? (window.scrollY / docHeight) * 100 : 0;
        progressBar.style.width = Math.min(Math.max(scrolled, 0), 100) + '%';
    }
    window.addEventListener('scroll', updateScrollProgress, { passive: true });
    window.addEventListener('resize', updateScrollProgress);
    updateScrollProgress();

    // ============ 滚动进入动画 ============
    const animatedElements = document.querySelectorAll(
        '.home-card, .value-card, .product-card, .work-card, .artist-card, .feedback-card, .study-step-card, .detail-section, .step-img'
    );

    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    entry.target.style.opacity = '1';
                    entry.target.style.transform = 'translateY(0)';
                    observer.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        });

        animatedElements.forEach(el => {
            if (el.classList.contains('fade-in-section')) return;
            if (!el.classList.contains('home-card')) {
                el.style.opacity = '0';
                el.style.transform = 'translateY(30px)';
                el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
            }
            observer.observe(el);
        });
    } else {
        animatedElements.forEach(el => {
            el.style.opacity = '1';
            el.style.transform = 'translateY(0)';
        });
    }

    // ============ 平滑滚动 ============
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', (e) => {
            e.preventDefault();
            const target = document.querySelector(anchor.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });

    // ============ 作品筛选（年画展示页） ============
    const filterTabs = document.querySelectorAll('.filter-tab');
    const worksGrid = document.getElementById('worksGrid');

    if (filterTabs.length && worksGrid) {
        filterTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                filterTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                const filter = tab.dataset.filter;
                const workCards = worksGrid.querySelectorAll('.work-card');

                workCards.forEach(card => {
                    let show;
                    if (filter === 'featured') {
                        show = (card.dataset.featured === '1');
                    } else {
                        show = (filter === 'all' || card.dataset.category === filter);
                    }
                    if (show) {
                        card.style.display = '';
                        setTimeout(() => {
                            card.style.opacity = '1';
                            card.style.transform = 'scale(1)';
                        }, 10);
                    } else {
                        card.style.opacity = '0';
                        card.style.transform = 'scale(0.9)';
                        setTimeout(() => {
                            card.style.display = 'none';
                        }, 300);
                    }
                });
            });
        });
    }

    // ============ 作品灯箱查看 ============
    const lightbox = document.getElementById('lightbox');
    const lightboxClose = document.getElementById('lightboxClose');
    const lightboxContent = document.getElementById('lightboxContent');
    const workCardsForLightbox = document.querySelectorAll('.work-card');

    if (lightbox && workCardsForLightbox.length) {
        workCardsForLightbox.forEach(card => {
            card.addEventListener('click', () => {
                const title = card.querySelector('h3')?.textContent || '';
                const desc = card.querySelector('p')?.textContent || '';
                const category = card.dataset.category || '';
                const imageUrl = card.querySelector('.work-image')?.style.backgroundImage.replace(/url\(['"]([^'"]*)['"]\)\)/, '$1') || '';

                lightboxContent.innerHTML = `
                    <img src="${imageUrl}" alt="${title}">
                    <div class="lb-info">
                        <h3>${title}</h3>
                        <div class="work-meta" style="border-top:none; padding-top:0; margin-bottom:12px;">
                            <span><i class="fas fa-tag"></i> ${getCategoryName(category)}</span>
                        </div>
                        <p>${desc}</p>
                    </div>
                `;
                lightbox.classList.add('active');
                document.body.style.overflow = 'hidden';
            });
        });

        lightboxClose?.addEventListener('click', closeLightbox);
        lightbox?.addEventListener('click', (e) => {
            if (e.target === lightbox) {
                closeLightbox();
            }
        });

        function closeLightbox() {
            lightbox.classList.remove('active');
            document.body.style.overflow = '';
        }
    }

    function getCategoryName(category) {
        const names = {
            menshen: '门神画',
            jixiang: '吉祥画',
            xiqu: '戏曲画',
            minsu: '民俗画',
            history: '历史画'
        };
        return names[category] || '木版年画';
    }

    // ============ 预约表单（仅处理通用交互，booking.html 自带独立提交逻辑） ============
    const bookingForm = document.getElementById('bookingForm');
    const bookingOptions = document.querySelectorAll('.booking-option');

    if (bookingOptions.length && bookingForm) {
        bookingOptions.forEach(option => {
            option.addEventListener('click', () => {
                bookingOptions.forEach(o => o.classList.remove('selected'));
                option.classList.add('selected');
            });
        });
    }

    // ============ 图片懒加载 ============
    if ('IntersectionObserver' in window) {
        const lazyImages = document.querySelectorAll('img[loading="lazy"]');
        const lazyObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const img = entry.target;
                    if (img.dataset.src) {
                        img.src = img.dataset.src;
                    }
                    img.removeAttribute('loading');
                    lazyObserver.unobserve(img);
                }
            });
        });

        lazyImages.forEach(img => lazyObserver.observe(img));
    }

    // ============ 统计数字动画 ============
    const statNumbers = document.querySelectorAll('.stat-number');
    if (statNumbers.length && 'IntersectionObserver' in window) {
        const statObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    animateNumber(entry.target);
                    statObserver.unobserve(entry.target);
                }
            });
        }, { threshold: 0.5 });

        statNumbers.forEach(stat => statObserver.observe(stat));
    }

    function animateNumber(el) {
        const text = el.textContent;
        const match = text.match(/(\d+)(.*)/);
        if (!match) return;

        const target = parseInt(match[1]);
        const suffix = match[2] || '';
        const duration = 1500;
        const startTime = window.performance.now();

        function update(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const easeProgress = 1 - Math.pow(1 - progress, 3);
            const current = Math.floor(target * easeProgress);
            el.textContent = current + suffix;

            if (progress < 1) {
                requestAnimationFrame(update);
            } else {
                el.textContent = target + suffix;
            }
        }

        requestAnimationFrame(update);
    }

    // ============ 导航当前页高亮 ============
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.nav-menu a').forEach(link => {
        const href = link.getAttribute('href');
        if (href === currentPage) {
            link.classList.add('active');
        }
    });

    // ============ 返回顶部按钮 ============
    const backToTop = document.getElementById('backToTop');
    if (backToTop) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 300) {
                backToTop.classList.add('show');
            } else {
                backToTop.classList.remove('show');
            }
        });
    }

})();
