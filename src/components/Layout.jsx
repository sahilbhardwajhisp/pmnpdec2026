import React from 'react';
import Header from './Header';
import Footer from './Footer';
import Pagination from './Pagination';
import { Outlet } from 'react-router-dom';

const Layout = ({ children, footerContent }) => {
    return (
        <div className="layout-container">
            <Header />
            <div className="content-wrapper">
                {children}
            </div>
            <Footer>{footerContent}</Footer>
        </div>
    );
};

export default Layout;
