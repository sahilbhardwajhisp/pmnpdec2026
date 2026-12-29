import React from 'react';
import dohLogo from '../assets/DOH Logo.png';
import nncLogo from '../assets/NNC2.png';
import dswdLogo from '../assets/DSWD_Full Color.png';
import pmnpLogo from '../assets/PMNP logo.png';
import bagongPhLogo from '../assets/Bagong Pilipinas_white.png';

function LogoLink({ href, label, children }) {
    return (
        <a className="header-logo-link" href={href} target="_blank" rel="noopener noreferrer"
            aria-label={`${label} (opens in a new tab)`}>
            {children}
        </a>
    );
}

const Header = () => {
    return (
        <header className="main-header">
            <div className="logo-section">
                <LogoLink href="https://doh.gov.ph" label="Department of Health (DOH)">
                    <img src={dohLogo} alt="DOH" className="logo" />
                </LogoLink>
                <LogoLink href="https://www.dswd.gov.ph" label="Department of Social Welfare and Development (DSWD)">
                    <img src={dswdLogo} alt="DSWD" className="logo" />
                </LogoLink>
                <LogoLink href="https://nnc.gov.ph" label="National Nutrition Council (NNC)">
                    <img src={nncLogo} alt="NNC" className="logo" />
                </LogoLink>
                <img src={bagongPhLogo} alt="Bagong PH" className="logo" />
                <h1 className="project-title">Philippine Multisectoral Nutrition Project</h1>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <button
                    onClick={() => {
                        if (!document.fullscreenElement) {
                            document.documentElement.requestFullscreen().catch(e => {
                                console.log(e);
                            });
                        } else {
                            if (document.exitFullscreen) {
                                document.exitFullscreen();
                            }
                        }
                    }}
                    style={{
                        background: 'rgba(255,255,255,0.2)',
                        border: 'none',
                        color: 'white',
                        padding: '0.4rem 0.8rem',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        fontSize: '0.85rem'
                    }}
                    title="Toggle Fullscreen"
                >
                    ⛶ Fullscreen
                </button>

                <span className="data-type-label">Official Data</span>

                <LogoLink href="https://doh.gov.ph/pmnp" label="Philippine Multisectoral Nutrition Project (PMNP)">
                    <img src={pmnpLogo} alt="PMNP" className="logo" style={{ height: '50px', width: 'auto' }} />
                </LogoLink>
            </div>
        </header>
    );
};

export default Header;
