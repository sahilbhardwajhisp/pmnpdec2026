import React, { useEffect, useId, useRef, useState } from 'react';

const quickLinks = [
    { label: 'Department of Health (DOH)', href: 'https://doh.gov.ph' },
    { label: 'Department of Social Welfare and Development (DSWD)', href: 'https://www.dswd.gov.ph' },
    { label: 'National Nutrition Council (NNC)', href: 'https://nnc.gov.ph' },
    { label: 'Philippine Multisectoral Nutrition Project (PMNP)', href: 'https://doh.gov.ph/pmnp' },
    { label: 'PMNP Alagang Pinas — YouTube channel', href: 'https://www.youtube.com/@PMNPAlagangPinas' },
];

function FooterQuickLinks() {
    const [isOpen, setIsOpen] = useState(false);
    const panelId = useId();
    const groupRef = useRef(null);
    const triggerRef = useRef(null);

    useEffect(() => {
        if (!isOpen) return;

        const dismissIfOutside = (event) => {
            if (!groupRef.current?.contains(event.target)) setIsOpen(false);
        };
        const dismissOnEscape = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                setIsOpen(false);
                triggerRef.current?.focus();
            }
        };

        document.addEventListener('pointerdown', dismissIfOutside);
        document.addEventListener('focusin', dismissIfOutside);
        document.addEventListener('keydown', dismissOnEscape);
        return () => {
            document.removeEventListener('pointerdown', dismissIfOutside);
            document.removeEventListener('focusin', dismissIfOutside);
            document.removeEventListener('keydown', dismissOnEscape);
        };
    }, [isOpen]);

    return (
        <div className="footer-quick-links" ref={groupRef}>
            <button type="button" className="footer-tab" ref={triggerRef}
                aria-expanded={isOpen} aria-controls={panelId}
                onClick={() => setIsOpen(open => !open)}>
                HOME | QUICK LINKS
            </button>
            <nav id={panelId} className="footer-links-popover" aria-labelledby={`${panelId}-title`} hidden={!isOpen}>
                <h2 id={`${panelId}-title`}>Quick links</h2>
                <p>Links open in a new tab.</p>
                <ul>
                    {quickLinks.map(({ label, href }) => (
                        <li key={href}>
                            <a href={href} target="_blank" rel="noopener noreferrer">
                                <span>{label}</span>
                                <small>{href.replace('https://', '')}</small>
                            </a>
                        </li>
                    ))}
                </ul>
            </nav>
        </div>
    );
}

const Footer = ({ children }) => {
    return (
        <footer className="page-footer">
            <div className="footer-content">
                <div className="footer-tabs">
                    <FooterQuickLinks />
                    <button className="footer-tab">METADATA</button>
                    <span className="version-info">Version (5.02)</span>
                </div>
                {children}
            </div>
            <div className="last-updated">Last updated: <span id="lastUpdated">{new Date().toLocaleDateString()}</span></div>
        </footer>
    );
};

export default Footer;
