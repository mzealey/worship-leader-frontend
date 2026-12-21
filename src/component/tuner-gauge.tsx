import { cents_to_needle_angle, TUNER_IN_TUNE_CENTS, TUNER_MAX_CENTS } from '../tuner';

const CX = 140;
const CY = 150;
const RADIUS = 104;

function polar_point(radius: number, angle_degrees: number) {
    const angle = (angle_degrees * Math.PI) / 180;
    return {
        x: CX + radius * Math.cos(angle),
        y: CY - radius * Math.sin(angle),
    };
}

function cents_to_arc_angle(cents: number): number {
    const clamped = Math.min(TUNER_MAX_CENTS, Math.max(-TUNER_MAX_CENTS, cents));
    return 180 - ((clamped + TUNER_MAX_CENTS) / (TUNER_MAX_CENTS * 2)) * 180;
}

function arc_path(radius: number, from_cents: number, to_cents: number): string {
    const start = polar_point(radius, cents_to_arc_angle(from_cents));
    const end = polar_point(radius, cents_to_arc_angle(to_cents));
    return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function tick_path(cents: number): string {
    const angle = cents_to_arc_angle(cents);
    const inner = polar_point(RADIUS - 15, angle);
    const outer = polar_point(RADIUS - 9, angle);
    return `M ${inner.x.toFixed(2)} ${inner.y.toFixed(2)} L ${outer.x.toFixed(2)} ${outer.y.toFixed(2)}`;
}

const GAUGE_TICKS = [-50, -25, 0, 25, 50] as const;

export interface TunerGaugeProps {
    /** Detected offset in cents from the target note, if any. */
    cents?: number;
    active: boolean;
    in_tune: boolean;
}

export function TunerGauge({ cents, active, in_tune }: TunerGaugeProps) {
    const needle_angle = cents_to_needle_angle(cents ?? 0);
    const has_reading = cents !== undefined;

    return (
        <svg className="tuner-gauge" viewBox="0 0 280 180" role="presentation" aria-hidden="true" focusable="false">
            <defs>
                <linearGradient id="tuner-gauge-gradient" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#e57373" />
                    <stop offset="22%" stopColor="#ffb74d" />
                    <stop offset="50%" stopColor="#66bb6a" />
                    <stop offset="78%" stopColor="#ffb74d" />
                    <stop offset="100%" stopColor="#e57373" />
                </linearGradient>
            </defs>

            <path d={arc_path(RADIUS, -TUNER_MAX_CENTS, TUNER_MAX_CENTS)} className="tuner-gauge-track" />
            <path d={arc_path(RADIUS, -TUNER_MAX_CENTS, TUNER_MAX_CENTS)} className="tuner-gauge-arc" />

            <path d={arc_path(RADIUS, -TUNER_IN_TUNE_CENTS - 2, TUNER_IN_TUNE_CENTS + 2)} className={`tuner-gauge-target${in_tune ? ' in-tune' : ''}`} />

            {GAUGE_TICKS.map((tick) => (
                <path key={tick} d={tick_path(tick)} className="tuner-gauge-tick" />
            ))}

            <text x="30" y="174" className="tuner-gauge-label" textAnchor="middle">
                -50
            </text>
            <text x="140" y="24" className="tuner-gauge-label" textAnchor="middle">
                0
            </text>
            <text x="250" y="174" className="tuner-gauge-label" textAnchor="middle">
                +50
            </text>

            <g
                className={`tuner-gauge-needle${active && has_reading ? ' active' : ''}${in_tune ? ' in-tune' : ''}`}
                style={{ transform: `rotate(${needle_angle}deg)`, transformOrigin: `${CX}px ${CY}px` }}
            >
                <line x1={CX} y1={CY - 20} x2={CX} y2={CY - 88} />
            </g>

            <circle cx={CX} cy={CY} r="9" className="tuner-gauge-pivot" />
            <circle cx={CX} cy={CY} r="3" className="tuner-gauge-pivot-dot" />
        </svg>
    );
}
