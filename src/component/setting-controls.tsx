import { t } from '@lingui/core/macro';
import { FormControlLabel, Slider, Switch } from '@mui/material';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import { useSetting, type Settings } from '../settings-store';
import { InfoTip } from './info-tip';

export type BooleanSettingKey = { [K in keyof Settings]-?: NonNullable<Settings[K]> extends boolean ? K : never }[keyof Settings];

interface SettingSwitchProps {
    setting: BooleanSettingKey;
    label: ReactNode;
    detail?: ReactNode;
    help?: string;
    helpLabel?: string;
    rowClassName?: string;
    labelClassName?: string;
    titleClassName?: string;
    switchSize?: 'small' | 'medium';
    target?: string;
}

export function SettingSwitch({
    setting,
    label,
    detail,
    help,
    helpLabel,
    rowClassName,
    labelClassName,
    titleClassName,
    switchSize,
    target,
}: SettingSwitchProps) {
    const [isSet, setSetting] = useSetting(setting) as [boolean, (_isSet: boolean) => void];

    const title = (
        <span className={clsx('setting-label-title', titleClassName)}>
            {label}
            {help ? <InfoTip text={help} label={helpLabel} /> : null}
        </span>
    );
    const label_content = detail ? (
        <span className="setting-label-content">
            {title}
            <span className="setting-label-detail">{detail}</span>
        </span>
    ) : help || titleClassName ? (
        title
    ) : (
        label
    );

    return (
        <div className={clsx('setting-row', rowClassName)} data-help-target={target ?? `setting-${setting}`}>
            <FormControlLabel
                className={clsx('setting-switch-label', labelClassName)}
                label={label_content}
                labelPlacement="start"
                control={<Switch size={switchSize} checked={!!isSet} onChange={(_e, checked) => setSetting(checked)} />}
            />
        </div>
    );
}

interface SettingSliderProps {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    suffix: string;
    help?: string;
    helpLabel?: string;
    target?: string;
    className?: string;
    headerClassName?: string;
    labelClassName?: string;
    valueClassName?: string;
    onChange: (value: number) => void;
}

export function SettingSlider({
    label,
    value,
    min,
    max,
    step,
    suffix,
    help,
    helpLabel,
    target,
    className,
    headerClassName,
    labelClassName,
    valueClassName,
    onChange,
}: SettingSliderProps) {
    return (
        <div className={clsx('setting-slider-field', className)} data-help-target={target}>
            <div className={clsx('setting-slider-header', headerClassName)}>
                <span className={clsx('setting-slider-label', labelClassName)}>
                    {label}
                    {help ? <InfoTip text={help} label={helpLabel} /> : null}
                </span>
                <span className={clsx('setting-slider-value', valueClassName)}>
                    {value}
                    {suffix}
                </span>
            </div>
            <Slider
                size="small"
                value={value}
                min={min}
                max={max}
                step={step}
                onChange={(_e, newValue) => onChange(Array.isArray(newValue) ? newValue[0] : newValue)}
                aria-label={label}
            />
        </div>
    );
}

interface AutoScrollSpeedControlProps {
    className?: string;
    labelClassName?: string;
    valueClassName?: string;
    headerClassName?: string;
    help?: string;
    target?: string;
}

export function AutoScrollSpeedControl({
    className,
    labelClassName,
    valueClassName,
    headerClassName,
    help,
    target = 'setting-auto-scroll-speed',
}: AutoScrollSpeedControlProps) {
    const [autoScrollSpeed, setAutoScrollSpeed] = useSetting('auto-scroll-speed');
    const scroll_speed = typeof autoScrollSpeed === 'number' && Number.isFinite(autoScrollSpeed) ? autoScrollSpeed : 10;

    return (
        <SettingSlider
            label={t`Auto-scroll speed`}
            value={scroll_speed}
            min={2}
            max={40}
            step={2}
            suffix=" px/s"
            help={help}
            target={target}
            className={clsx('view-options-field', className)}
            headerClassName={clsx('view-options-slider-header', headerClassName)}
            labelClassName={clsx('view-options-field-label', labelClassName)}
            valueClassName={clsx('view-options-slider-value', valueClassName)}
            onChange={setAutoScrollSpeed}
        />
    );
}
