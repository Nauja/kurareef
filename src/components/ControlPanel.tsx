import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import OverlayTrigger from 'react-bootstrap/OverlayTrigger';
import Row from 'react-bootstrap/Row';
import Tooltip from 'react-bootstrap/Tooltip';
import { RULE_PRESETS } from '../simulation/presets';
import type { ReefParams, RulePresetKey } from '../simulation/types';
import { ParamSlider } from './ParamSlider';

const PRESET_KEYS = Object.keys(RULE_PRESETS) as RulePresetKey[];
const PRESET_GROUP_LABEL = 'Kuramoto phase-locked pulse preset';

interface Props {
  params: ReefParams;
  onChange: (change: Partial<ReefParams>) => void;
}

export function ControlPanel({ params, onChange }: Props) {
  const selectPreset = (rulePreset: RulePresetKey) => onChange({ rulePreset });

  return (
    <Card.Body as="section" id="controls" className="reef-controls">
      <Row className="justify-content-center">
        <Col md={10} lg={9} xl={8}>
          <Row xs={1} md={4} className="reef-settings-grid gx-4 gy-3">
        <Col>
          <div className="reef-controls__mode">
            <span className="reef-controls__label">
              Simulation mode
              <OverlayTrigger
                placement="top"
                overlay={
                  <Tooltip id="simulation-mode-tooltip">
                    Select a behavior profile that changes how reef life synchronizes, follows algae
                    pulses, and grazes.
                  </Tooltip>
                }
              >
                <button type="button" className="reef-help-trigger" aria-label="Simulation mode help">
                  <i className="bi bi-info-circle" aria-hidden="true" />
                </button>
              </OverlayTrigger>
            </span>
            <Form.Select
              aria-label={PRESET_GROUP_LABEL}
              value={params.rulePreset}
              onChange={(event) => selectPreset(event.target.value as RulePresetKey)}
            >
              {PRESET_KEYS.map((key) => (
                <option key={key} value={key}>
                  {RULE_PRESETS[key].label}
                </option>
              ))}
            </Form.Select>
          </div>
        </Col>
        <Col>
          <ParamSlider
            id="tempo"
            label="Tempo"
            description="Sets the pace of organism pulses and the chiptune soundtrack."
            value={params.tempoBpm}
            min={40}
            max={180}
            step={5}
            format={(value) => `${value} BPM`}
            onChange={(tempoBpm) => onChange({ tempoBpm })}
          />
        </Col>
        <Col>
          <ParamSlider
            id="coupling"
            label="Kuramoto coupling"
            description="Controls how strongly nearby organisms synchronize their phases."
            value={params.kuramotoCoupling}
            min={0}
            max={3}
            step={0.05}
            format={(value) => value.toFixed(2)}
            onChange={(kuramotoCoupling) => onChange({ kuramotoCoupling })}
          />
        </Col>
        <Col>
          <ParamSlider
            id="light"
            label="Light intensity"
            description="Changes algae photosynthesis, growth, and pulse strength."
            value={params.lightIntensity}
            min={0}
            max={100}
            step={5}
            format={(value) => `${value}%`}
            onChange={(lightIntensity) => onChange({ lightIntensity })}
          />
        </Col>
          </Row>
        </Col>
      </Row>
    </Card.Body>
  );
}
