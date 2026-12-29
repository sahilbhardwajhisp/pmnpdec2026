export const CONFIG = {
    // ODK Central API credentials - REMOVED FOR SECURITY
    // Credentials are now handled server-side by the proxy
    // USERNAME: import.meta.env.VITE_ODK_USERNAME || '',
    // PASSWORD: import.meta.env.VITE_ODK_PASSWORD || '',

    // API Configuration
    API_BASE_URL: import.meta.env.VITE_API_BASE_URL || '',
    PROJECT_ID: import.meta.env.VITE_ODK_PROJECT_ID || 1,
    PROXY_SERVER: import.meta.env.VITE_PROXY_SERVER || '',
    USE_PROXY: import.meta.env.VITE_USE_PROXY === 'true' || import.meta.env.VITE_USE_PROXY === true,

    // UI Configuration  
    SHOW_RECENT_SUBMISSIONS: import.meta.env.VITE_SHOW_RECENT_SUBMISSIONS !== 'false'  // Default: true
};
