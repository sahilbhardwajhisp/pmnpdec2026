import { createElement } from 'react';
import { Bar as BarChart, Doughnut as DoughnutChart, Pie as PieChart, PolarArea as PolarAreaChart } from 'react-chartjs-2';
import { NO_DATA, isReported } from '../utils/dataAvailability';

// Check only plotted series: colors, target values, and labels aren't observations.
function ReportedChart({ chart, data, ...props }) {
    const series = data.datasets ?? [];
    if (series.some(s => s.data?.some(n => isReported(n) && n !== 0))) {
        return createElement(chart, { data, ...props });
    }

    // Without bars or slices to draw, show only the labels that actually reported zero.
    const zeros = series.flatMap(s => (s.data ?? []).flatMap((n, i) => n === 0
        ? [[s.label, data.labels?.[i]].filter(Boolean).join(' · ')] : []));
    const title = props.options?.plugins?.title;
    return (
        <div className="reported-chart-fallback">
            {title?.display && <h4>{title.text}</h4>}
            {zeros.length ? <ul aria-label="Reported values">
                {zeros.map((label, i) => <li key={i}>{label && `${label}: `}<strong>0</strong></li>)}
            </ul> : <p className="chart-status" role="status">{NO_DATA}</p>}
        </div>
    );
}

export const Bar = props => <ReportedChart chart={BarChart} {...props} />;
export const Doughnut = props => <ReportedChart chart={DoughnutChart} {...props} />;
export const Pie = props => <ReportedChart chart={PieChart} {...props} />;
export const PolarArea = props => <ReportedChart chart={PolarAreaChart} {...props} />;
