import React from 'react';
import { useNavigate } from 'react-router-dom';
import { getFormNavigation } from '../data/forms-config';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const Pagination = ({ currentFormId }) => {
    const navigate = useNavigate();
    const nav = getFormNavigation(currentFormId);

    if (!nav) return null;

    const { previous, next, index, total } = nav;

    return (
        <div className="pagination-container" style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            background: 'white',
            padding: '8px 20px',
            borderRadius: '24px',
            boxShadow: 'var(--shadow)', // Using CSS variable
            margin: '0 1rem'
        }}>
            <button
                className="page-btn"
                disabled={!previous}
                onClick={() => previous && navigate('/' + previous.htmlFile)}
                title={previous ? `Previous: ${previous.name}` : ''}
                style={{
                    background: 'none',
                    border: 'none',
                    cursor: previous ? 'pointer' : 'default',
                    color: previous ? 'var(--primary-color)' : '#ccc',
                    display: 'flex',
                    alignItems: 'center',
                    padding: '4px'
                }}
            >
                <ChevronLeft size={24} />
                <span style={{ marginRight: '4px', fontSize: '0.85em', fontWeight: 'bold' }}>PREV</span>
            </button>

            <span className="page-info" style={{ fontWeight: 700, color: 'var(--text-dark)', fontSize: '1rem' }}>
                Page {index} of {total}
            </span>

            <button
                className="page-btn"
                disabled={!next}
                onClick={() => next && navigate('/' + next.htmlFile)}
                title={next ? `Next: ${next.name}` : ''}
                style={{
                    background: 'none',
                    border: 'none',
                    cursor: next ? 'pointer' : 'default',
                    color: next ? 'var(--primary-color)' : '#ccc',
                    display: 'flex',
                    alignItems: 'center',
                    padding: '4px'
                }}
            >
                <span style={{ marginRight: '4px', fontSize: '0.85em', fontWeight: 'bold' }}>NEXT</span>
                <ChevronRight size={24} />
            </button>
        </div>
    );
};

export default Pagination;
