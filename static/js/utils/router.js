export default class Router {
    constructor(routes) {
        this.routes = routes;
        window.addEventListener('hashchange', () => this.handleRoute());
        this.handleRoute();
    }

    getCurrentPath() {
        // Remove leading # and trailing slash
        return window.location.hash.replace(/^#/, '').replace(/\/$/, '') || '/';
    }

    handleRoute() {
        const path = this.getCurrentPath();
        let matched = null;

        for (const route of this.routes) {
            if (typeof route.path === 'string' && route.path === path) {
                matched = route;
                break;
            }
            if (route.path instanceof RegExp && route.path.test(path)) {
                matched = route;
                break;
            }
        }

        if (matched && typeof matched.component === 'function') {
            matched.component();
        } else {
            // 404 fallback
            const notFound = this.routes.find(r => r.path === '404');
            if (notFound && typeof notFound.component === 'function') {
                notFound.component();
            }
        }
    }

    navigate(path) {
        window.location.hash = path.startsWith('#') ? path : `#${path}`;
    }
} 