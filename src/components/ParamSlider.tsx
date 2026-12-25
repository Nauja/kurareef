import type { CSSProperties } from 'react';
import OverlayTrigger from 'react-bootstrap/OverlayTrigger';
import Form from 'react-bootstrap/Form';
import Tooltip from 'react-bootstrap/Tooltip';

interface Props {
  id: string;
  label: string;
  description: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}

export function ParamSlider({ id, label, description, value, min, max, step, format, onChange }: Props) {
  const fill = { '--reef-fill': `${((value - min) / (max - min)) * 100}%` } as CSSProperties;

  return (
    <Form.Group controlId={id}>
      <div className="reef-slider__label-row">
        <Form.Label className="reef-slider__label">{label}</Form.Label>
        <OverlayTrigger
          placement="top"
          overlay={<Tooltip id={`${id}-tooltip`}>{description}</Tooltip>}
        >
          <button type="button" className="reef-help-trigger" aria-label={`${label} help`}>
            <i className="bi bi-info-circle" aria-hidden="true" />
          </button>
        </OverlayTrigger>
      </div>
      <div className="reef-slider">
        <Form.Range
          min={min}
          max={max}
          step={step}
          value={value}
          style={fill}
          aria-valuetext={format(value)}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <output htmlFor={id} className="reef-slider__value">
          {format(value)}
        </output>
      </div>
    </Form.Group>
  );
}
