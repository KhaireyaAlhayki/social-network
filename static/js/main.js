import Router from './utils/router.js';
import { renderLogin } from './components/login.js';
import { renderSignup } from './components/signup.js';
import { renderHome } from './components/home.js';
import { renderError, renderErrorFromURL } from './components/error.js';

// Application version and build information
const APP_VERSION = '1.0.0';
const BUILD_DATE = '2025-05-29';

console.info(`[App] ConnectHub v${APP_VERSION} (built: ${BUILD_DATE})`);
console.debug('[App] Initializing application');

// Redirect old hash-based URLs to clean URLs
if (window.location.hash.startsWith('#/')) {
    const cleanPath = window.location.hash.replace(/^#/, '');
    window.history.replaceState({}, '', cleanPath);
}

// Initialize the application when DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
    console.info('[App] DOM content loaded, starting application initialization');
    
    const appContainer = document.getElementById('app');
    if (!appContainer) {
        console.error('[App] Fatal: #app container not found in DOM');
        document.body.innerHTML = '<div class="fatal-error">Application initialization failed: app container not found.</div>';
        return;
    }
    
    // Create main application structure
    appContainer.innerHTML = `
        <div id="main-content"></div>
    `;

    // Define application routes
    const routes = [
        { path: '/', component: renderLogin },
        { path: '/signup', component: renderSignup },
        { path: '/home', component: renderHome },
        { path: '/error', component: renderErrorFromURL },
        { path: '404', component: () => renderError('404', 'Page Not Found') }
    ];

    console.debug('[App] Defining application routes:', routes.map(r => typeof r.path === 'string' ? r.path : 'RegExp'));

    // Initialize router
    try {
        console.debug('[App] Initializing router');
        const router = new Router(routes);
        window.appRouter = router;
        console.info('[App] Router initialized successfully');
    } catch (error) {
        console.error('[App] Router initialization failed:', error.message || error);
        renderError('500', 'Router Initialization Failed');
        return;
    }

    // Intercept link clicks for SPA navigation
    document.addEventListener('click', (event) => {
        const link = event.target.closest('a');
        if (link &&
            link.href.startsWith(window.location.origin) &&
            !link.hasAttribute('data-no-spa') &&
            !link.hasAttribute('download') &&
            link.target !== '_blank') {
            const destination = link.pathname + link.search + link.hash;
            console.debug(`[App] Intercepted click on link to: ${destination}`);
            event.preventDefault();
            window.appRouter.navigate(destination);
        }
    });

    console.info('[App] Application initialization completed successfully');
});

// Track application lifecycle events
window.addEventListener('load', () => {
    console.info('[App] Window load event fired, application fully loaded');
    // Calculate and log performance metrics
    if (window.performance) {
        const perfData = window.performance.timing;
        const pageLoadTime = perfData.loadEventEnd - perfData.navigationStart;
        const domReadyTime = perfData.domComplete - perfData.domLoading;
        console.debug('[App] Performance metrics:', {
            pageLoadTime: `${pageLoadTime}ms`,
            domReadyTime: `${domReadyTime}ms`
        });
    }
});