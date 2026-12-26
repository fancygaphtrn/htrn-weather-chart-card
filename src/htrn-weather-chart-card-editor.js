import { LitElement, html, css } from 'lit';
// Claude start 2026-12-12
import { FORECAST_DEFAULTS } from './const.js';
// Claude end 2026-12-12

const TOP_SCHEMA = [
  {
    name: 'entity',
    title: 'Entity',
    required: true,
    selector: { entity: { domain: 'weather' } },
  },
  {
    name: 'title',
    title: 'Title',
    selector: { text: {} },
  },
  {
    name: 'forecast_type',
    title: 'Forecast type',
    selector: {
      select: {
        mode: 'list',
        options: [
          { value: 'daily', label: 'Daily forecast' },
          { value: 'twice_daily', label: 'Twice Daily forecast' },
          { value: 'hourly', label: 'Hourly forecast' },
        ],
      },
    },
  },
  {
    name: 'chart_style',
    title: 'Chart style',
    selector: {
      select: {
        mode: 'list',
        options: [
          { value: 'style1', label: 'Chart style 1' },
          { value: 'style2', label: 'Chart style 2' },
        ],
      },
    },
  },
];

const LANGUAGE_OPTIONS = [
  { value: 'default', label: 'HA Default' },
  { value: 'bg', label: 'Bulgarian' },
  { value: 'ca', label: 'Catalan' },
  { value: 'cs', label: 'Czech' },
  { value: 'da', label: 'Danish' },
  { value: 'nl', label: 'Dutch' },
  { value: 'en', label: 'English' },
  { value: 'fi', label: 'Finnish' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
  { value: 'el', label: 'Greek' },
  { value: 'hu', label: 'Hungarian' },
  { value: 'it', label: 'Italian' },
  { value: 'ko', label: '한국어' },
  { value: 'lt', label: 'Lithuanian' },
  { value: 'nb', label: 'Norwegian' },
  { value: 'pl', label: 'Polish' },
  { value: 'pt', label: 'Portuguese' },
  { value: 'ro', label: 'Romanian' },
  { value: 'ru', label: 'Russian' },
  { value: 'sk', label: 'Slovak' },
  { value: 'es', label: 'Spanish' },
  { value: 'sv', label: 'Swedish' },
  { value: 'uk', label: 'Ukrainian' },
];

const LANGUAGE_SCHEMA = [
  {
    name: 'locale_select',
    title: 'Select custom language',
    selector: {
      select: {
        mode: 'dropdown',
        options: LANGUAGE_OPTIONS,
      },
    },
  },
];

const ICON_STYLE_SCHEMA = [
  {
    name: 'icon_style',
    title: 'Animated icon style',
    selector: {
      select: {
        mode: 'list',
        options: [
          { value: 'style1', label: 'Style 1' },
          { value: 'style2', label: 'Style 2' },
        ],
      },
    },
  },
];

const FORECAST_SCHEMA = [
  {
    name: 'condition_icons',
    title: 'Show Condition Icons',
    selector: { boolean: {} },
  },
  {
    name: 'show_descriptions',
    title: 'Show NWS Forecast Descriptions',
    selector: { boolean: {} },
  },
  {
    name: 'description_type',
    title: 'Forecast Description Type',
    selector: {
      select: {
        mode: 'list',
        options: [
          { value: 'detailed', label: 'Detailed' },
          { value: 'short', label: 'Short' },
        ],
      },
    },
  },
  {
    name: 'show_wind_forecast',
    title: 'Show Wind Forecast',
    selector: { boolean: {} },
  },
  {
    name: 'round_temp',
    title: 'Rounding Temperatures',
    selector: { boolean: {} },
  },
  {
    name: 'disable_animation',
    title: 'Disable Chart Animation',
    selector: { boolean: {} },
  },
  {
    name: 'precipitation_type',
    title: 'Precipitation Type',
    selector: {
      select: {
        mode: 'dropdown',
        options: [
          { value: 'rainfall', label: 'Rainfall' },
          { value: 'probability', label: 'Probability' },
        ],
      },
    },
  },
  {
    name: 'show_probability',
    title: 'Show precipitation probability',
    selector: { boolean: {} },
  },
  {
    name: 'precip_bar_size',
    title: 'Precipitation Bar Size %',
    selector: { number: { min: 0, max: 100, mode: 'box' } },
  },
  {
    name: 'labels_font_size',
    title: 'Labels Font Size',
    selector: { number: { min: 1, max: 100, mode: 'box' } },
  },
  {
    name: 'chart_height',
    title: 'Chart height',
    selector: { number: { min: 50, max: 1000, mode: 'box' } },
  },
  {
    name: 'number_of_forecasts',
    title: 'Number of forecasts (0 = auto)',
    selector: { number: { min: 0, max: 100, mode: 'box' } },
  },
];

const UNITS_SCHEMA = [
  {
    name: 'pressure',
    title: 'Convert pressure to',
    selector: {
      select: {
        mode: 'dropdown',
        options: [
          { value: 'default', label: 'Entity Default' },
          { value: 'hPa', label: 'hPa' },
          { value: 'mmHg', label: 'mmHg' },
          { value: 'inHg', label: 'inHg' },
          { value: 'kPa', label: 'kPa' },
          { value: 'mbar', label: 'mbar' },
        ],
      },
    },
  },
  {
    name: 'speed',
    title: 'Convert wind speed to',
    selector: {
      select: {
        mode: 'dropdown',
        options: [
          { value: 'default', label: 'Entity Default' },
          { value: 'km/h', label: 'km/h' },
          { value: 'm/s', label: 'm/s' },
          { value: 'Bft', label: 'Bft' },
          { value: 'mph', label: 'mph' },
          { value: 'kn', label: 'kn' },
        ],
      },
    },
  },
];

const ALT_SCHEMA = [
  { name: 'temp', title: 'Alternative temperature sensor', selector: { entity: { domain: 'sensor' } } },
  { name: 'feels_like', title: 'Alternative feels like temperature sensor', selector: { entity: { domain: 'sensor' } } },
  { name: 'press', title: 'Alternative pressure sensor', selector: { entity: { domain: 'sensor' } } },
  { name: 'humid', title: 'Alternative humidity sensor', selector: { entity: { domain: 'sensor' } } },
  { name: 'uv', title: 'Alternative UV index sensor', selector: { entity: { domain: 'sensor' } } },
  { name: 'winddir', title: 'Alternative wind bearing sensor', selector: { entity: { domain: 'sensor' } } },
  { name: 'windspeed', title: 'Alternative wind speed sensor', selector: { entity: { domain: 'sensor' } } },
  { name: 'dew_point', title: 'Alternative dew point sensor', selector: { entity: { domain: 'sensor' } } },
  { name: 'wind_gust_speed', title: 'Alternative wind gust speed sensor', selector: { entity: { domain: 'sensor' } } },
  { name: 'visibility', title: 'Alternative visibility sensor', selector: { entity: { domain: 'sensor' } } },
  { name: 'option1', title: 'Alternative sensor 1', selector: { entity: { domain: 'sensor' } } },
  { name: 'option2', title: 'Alternative sensor 2', selector: { entity: { domain: 'sensor' } } },
  { name: 'option3', title: 'Alternative sensor 3', selector: { entity: { domain: 'sensor' } } },
];

const NUMERIC_KEYS = new Set([
  'time_size',
  'day_date_size',
  'icons_size',
  'current_temp_size',
]);

class HTRNWeatherChartCardEditor extends LitElement {
  static get properties() {
    return {
      _config: { type: Object },
      currentPage: { type: String },
      hass: { type: Object },
    };
  }

  static get styles() {
    return css`
      .switch-label {
        padding-left: 14px;
      }
      .switch-container {
        display: flex;
        align-items: center;
        margin-bottom: 12px;
      }
      .page-container {
        display: none;
      }
      .page-container.active {
        display: block;
      }
      .time-container,
      .icon-container {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
        margin-bottom: 12px;
      }
      .switch-right {
        display: flex;
        align-items: center;
      }
      .checkbox-container {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .textfield-container {
        display: flex;
        flex-direction: column;
        margin-bottom: 14px;
        gap: 16px;
      }
      .buttons-container {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        border-bottom: 2px solid var(--divider-color, #ccc);
        padding-bottom: 10px;
        margin-bottom: 20px;
      }
      .tab-btn {
        background: none;
        border: none;
        border-bottom: 2px solid transparent;
        padding: 8px 12px;
        font-family: inherit;
        font-size: 14px;
        font-weight: 500;
        text-transform: uppercase;
        color: var(--primary-text-color);
        cursor: pointer;
      }
      .tab-btn.active {
        color: var(--primary-color);
        border-bottom-color: var(--primary-color);
      }
      .flex-container {
        display: flex;
        flex-direction: row;
        gap: 16px;
      }
      .flex-container ha-textfield {
        flex: 1 1 50%;
      }
      h4, h5 {
        margin: 16px 0 8px;
      }
    `;
  }

  constructor() {
    super();
    this.currentPage = 'card';
  }

  setConfig(config) {
    if (!config) {
      throw new Error('Invalid configuration');
    }
    this._config = {
      ...config,
      forecast: { ...(config.forecast || {}) },
      units: { ...(config.units || {}) },
    };
  }

  get config() {
    return this._config;
  }

  _hasAttribute(attrName, configKey) {
    if (!this._config) return false;
    if (this._config[configKey] !== undefined) return true;
    const entityState = this.hass?.states?.[this._config.entity];
    return entityState?.attributes?.[attrName] !== undefined;
  }

  _fireConfigChanged(newConfig) {
    this._config = newConfig;
    this.dispatchEvent(
      new CustomEvent('config-changed', {
        detail: { config: newConfig },
        bubbles: true,
        composed: true,
      })
    );
  }

  _cloneConfig() {
    return {
      ...this._config,
      forecast: { ...(this._config.forecast || {}) },
      units: { ...(this._config.units || {}) },
    };
  }

  _valueChanged(event, key) {
    if (!this._config) return;

    const target = event.target;
    let value = target.checked !== undefined ? target.checked : target.value;

    if (NUMERIC_KEYS.has(key)) {
      value = value === '' ? undefined : Number(value);
    }

    const newConfig = this._cloneConfig();

    if (value === undefined || value === '') {
      delete newConfig[key];
    } else {
      newConfig[key] = value;
    }

    this._fireConfigChanged(newConfig);
  }

  _topFormChanged(event) {
    event.stopPropagation();
    const data = event.detail.value || {};
    const newConfig = this._cloneConfig();
    newConfig.entity = data.entity || '';
    if (data.title) {
      newConfig.title = data.title;
    } else {
      delete newConfig.title;
    }
    newConfig.forecast.type = data.forecast_type || 'daily';
    newConfig.forecast.style = data.chart_style || 'style1';
    this._fireConfigChanged(newConfig);
  }

  _iconStyleFormChanged(event) {
    event.stopPropagation();
    const data = event.detail.value || {};
    const newConfig = this._cloneConfig();
    newConfig.icon_style = data.icon_style || 'style1';
    this._fireConfigChanged(newConfig);
  }

  _languageFormChanged(event) {
    event.stopPropagation();
    const data = event.detail.value || {};
    const newConfig = this._cloneConfig();
    if (!data.locale_select || data.locale_select === 'default') {
      delete newConfig.locale;
    } else {
      newConfig.locale = data.locale_select;
    }
    this._fireConfigChanged(newConfig);
  }

  _forecastFormChanged(event) {
    event.stopPropagation();
    const data = event.detail.value || {};
    const newConfig = this._cloneConfig();

    newConfig.forecast.condition_icons = data.condition_icons !== false;
    newConfig.forecast.show_wind_forecast = data.show_wind_forecast !== false;
    newConfig.forecast.show_descriptions = Boolean(data.show_descriptions);
    newConfig.forecast.description_type = data.description_type || 'detailed';
    newConfig.forecast.round_temp = Boolean(data.round_temp);
    newConfig.forecast.disable_animation = Boolean(data.disable_animation);
    newConfig.forecast.precipitation_type = data.precipitation_type || 'rainfall';
    newConfig.forecast.show_probability = Boolean(data.show_probability);

    // Claude start 2026-12-12
    newConfig.forecast.precip_bar_size =
      data.precip_bar_size === undefined || data.precip_bar_size === ''
        ? FORECAST_DEFAULTS.precip_bar_size
        : Number(data.precip_bar_size);
    // Claude end 2026-12-12

    // Claude start 2026-12-12
    newConfig.forecast.labels_font_size =
      data.labels_font_size === undefined || data.labels_font_size === ''
        ? FORECAST_DEFAULTS.labels_font_size
        : Number(data.labels_font_size);
    // Claude end 2026-12-12

    // Claude start 2026-12-12
    newConfig.forecast.chart_height =
      data.chart_height === undefined || data.chart_height === ''
        ? FORECAST_DEFAULTS.chart_height
        : Number(data.chart_height);
    // Claude end 2026-12-12

    // Claude start 2026-12-12
    newConfig.forecast.number_of_forecasts =
      data.number_of_forecasts === undefined || data.number_of_forecasts === ''
        ? FORECAST_DEFAULTS.number_of_forecasts
        : Number(data.number_of_forecasts);
    // Claude end 2026-12-12

    this._fireConfigChanged(newConfig);
  }

  _unitsFormChanged(event) {
    event.stopPropagation();
    const data = event.detail.value || {};
    const newConfig = this._cloneConfig();

    if (!data.pressure || data.pressure === 'default') {
      delete newConfig.units.pressure;
    } else {
      newConfig.units.pressure = data.pressure;
    }

    if (!data.speed || data.speed === 'default') {
      delete newConfig.units.speed;
    } else {
      newConfig.units.speed = data.speed;
    }

    this._fireConfigChanged(newConfig);
  }

  _altFormChanged(event) {
    event.stopPropagation();
    const formData = event.detail.value || {};
    const newConfig = this._cloneConfig();

    ALT_SCHEMA.forEach(({ name }) => {
      if (formData[name]) {
        newConfig[name] = formData[name];
      } else {
        delete newConfig[name];
      }
    });

    this._fireConfigChanged(newConfig);
  }

  showPage(pageName) {
    this.currentPage = pageName;
  }

  _computeLabel(schema) {
    return schema.title || schema.name;
  }

  _renderSwitch(label, configKey, defaultValue = true) {
    const rawVal = this._config?.[configKey];
    const checked = defaultValue ? rawVal !== false : rawVal === true;

    return html`
      <div class="switch-container">
        <ha-switch
          .checked=${checked}
          @change=${(e) => this._valueChanged(e, configKey)}
        ></ha-switch>
        <label class="switch-label">${label}</label>
      </div>
    `;
  }

  render() {
    if (!this._config || !this.hass) return html``;

    const forecastConfig = this._config.forecast || {};
    const unitsConfig = this._config.units || {};

    const hasApparentTemp = this._hasAttribute('apparent_temperature', 'feels_like');
    const hasUvIndex = this._hasAttribute('uv_index', 'uv');
    const hasDewpoint = this._hasAttribute('dew_point', 'dew_point');
    const hasWindGust = this._hasAttribute('wind_gust_speed', 'wind_gust_speed');
    const hasVisibility = this._hasAttribute('visibility', 'visibility');

    const topData = {
      entity: this._config.entity || '',
      title: this._config.title || '',
      forecast_type: forecastConfig.type || 'daily',
      chart_style: forecastConfig.style || 'style1',
    };

    const iconStyleData = {
      icon_style: this._config.icon_style || 'style1',
    };

    const languageData = {
      locale_select: this._config.locale || 'default',
    };

    const forecastData = {
      condition_icons: forecastConfig.condition_icons !== false,
      show_wind_forecast: forecastConfig.show_wind_forecast !== false,
      show_descriptions: forecastConfig.show_descriptions === true,
      description_type: forecastConfig.description_type || 'detailed',
      round_temp: forecastConfig.round_temp === true,
      disable_animation: forecastConfig.disable_animation === true,
      precipitation_type: forecastConfig.precipitation_type || 'rainfall',
      show_probability: forecastConfig.show_probability === true,
      // Claude start 2026-12-12
      precip_bar_size: Number(forecastConfig.precip_bar_size ?? FORECAST_DEFAULTS.precip_bar_size),
      labels_font_size: Number(forecastConfig.labels_font_size ?? FORECAST_DEFAULTS.labels_font_size),
      chart_height: Number(forecastConfig.chart_height ?? FORECAST_DEFAULTS.chart_height),
      number_of_forecasts: Number(forecastConfig.number_of_forecasts ?? FORECAST_DEFAULTS.number_of_forecasts),
      // Claude end 2026-12-12
    };

    const unitsData = {
      pressure: unitsConfig.pressure || 'default',
      speed: unitsConfig.speed || 'default',
    };

    return html`
      <div>
        <ha-form
          .hass=${this.hass}
          .data=${topData}
          .schema=${TOP_SCHEMA}
          .computeLabel=${this._computeLabel}
          @value-changed=${this._topFormChanged}
        ></ha-form>

        <h4>Settings:</h4>
        <div class="buttons-container">
          ${[
            { id: 'card', label: 'Main' },
            { id: 'forecast', label: 'Forecast' },
            { id: 'units', label: 'Units' },
            { id: 'alternate', label: 'Alternate entities' },
          ].map(
            (tab) => html`
              <button
                type="button"
                class="tab-btn ${this.currentPage === tab.id ? 'active' : ''}"
                @click=${() => this.showPage(tab.id)}
              >
                ${tab.label}
              </button>
            `
          )}
        </div>

        <!-- Main Settings Page -->
        <div class="page-container ${this.currentPage === 'card' ? 'active' : ''}">
          ${this._renderSwitch('Show Main', 'show_main', true)}
          ${hasApparentTemp ? this._renderSwitch('Show Feels Like Temperature', 'show_feels_like', false) : ''}
          ${this._renderSwitch('Show Weather Description', 'show_description', false)}
          ${this._renderSwitch('Show Current Temperature', 'show_temperature', true)}
          ${this._renderSwitch('Show Current Weather Condition', 'show_current_condition', true)}
          ${this._renderSwitch('Show Attributes', 'show_attributes', true)}
          ${this._renderSwitch('Show Humidity', 'show_humidity', true)}
          ${this._renderSwitch('Show Pressure', 'show_pressure', true)}
          ${this._renderSwitch('Show Sun', 'show_sun', true)}
          ${hasUvIndex ? this._renderSwitch('Show UV Index', 'show_uv_index', true) : ''}
          ${this._renderSwitch('Show Wind Direction', 'show_wind_direction', true)}
          ${this._renderSwitch('Show Wind Speed', 'show_wind_speed', true)}
          ${hasDewpoint ? this._renderSwitch('Show Dew Point', 'show_dew_point', false) : ''}
          ${hasWindGust ? this._renderSwitch('Show Wind Gust Speed', 'show_wind_gust_speed', false) : ''}
          ${hasVisibility ? this._renderSwitch('Show Visibility', 'show_visibility', false) : ''}
          ${this._renderSwitch('Show when last data changed', 'show_last_changed', false)}
          ${this._renderSwitch('Use 12-Hour Format', 'use_12hour_format', false)}
          ${this._renderSwitch('Autoscroll', 'autoscroll', false)}

          <div class="time-container">
            <div class="switch-right">
              <ha-switch
                .checked=${this._config.show_time === true}
                @change=${(e) => this._valueChanged(e, 'show_time')}
              ></ha-switch>
              <label class="switch-label">Show Current Time</label>
            </div>
            ${this._config.show_time
              ? html`
                  <div class="switch-right checkbox-container">
                    <ha-checkbox
                      .checked=${this._config.show_time_seconds === true}
                      @change=${(e) => this._valueChanged(e, 'show_time_seconds')}
                    ></ha-checkbox>
                    <label>Show Seconds</label>
                  </div>
                  <div class="switch-right checkbox-container">
                    <ha-checkbox
                      .checked=${this._config.show_day === true}
                      @change=${(e) => this._valueChanged(e, 'show_day')}
                    ></ha-checkbox>
                    <label>Show Day</label>
                  </div>
                  <div class="switch-right checkbox-container">
                    <ha-checkbox
                      .checked=${this._config.show_date === true}
                      @change=${(e) => this._valueChanged(e, 'show_date')}
                    ></ha-checkbox>
                    <label>Show Date</label>
                  </div>
                `
              : ''}
          </div>

          ${this._config.show_time
            ? html`
                <div class="flex-container" style="margin-bottom: 16px;">
                  <ha-textfield
                    label="Time text size"
                    type="number"
                    .value=${String(this._config.time_size ?? 26)}
                    @change=${(e) => this._valueChanged(e, 'time_size')}
                  ></ha-textfield>
                  <ha-textfield
                    label="Day and date text size"
                    type="number"
                    .value=${String(this._config.day_date_size ?? 15)}
                    @change=${(e) => this._valueChanged(e, 'day_date_size')}
                  ></ha-textfield>
                </div>
              `
            : ''}

          <div class="icon-container">
            <div class="switch-right">
              <ha-switch
                .checked=${this._config.animated_icons === true}
                @change=${(e) => this._valueChanged(e, 'animated_icons')}
              ></ha-switch>
              <label class="switch-label">Use Animated Icons</label>
            </div>
          </div>

          ${this._config.animated_icons
            ? html`
                <div style="margin-bottom: 16px;">
                  <ha-form
                    .hass=${this.hass}
                    .data=${iconStyleData}
                    .schema=${ICON_STYLE_SCHEMA}
                    .computeLabel=${this._computeLabel}
                    @value-changed=${this._iconStyleFormChanged}
                  ></ha-form>
                </div>
              `
            : ''}

          <div class="textfield-container">
            <div class="flex-container">
              <ha-textfield
                label="Icon Size (animated/custom)"
                type="number"
                .value=${String(this._config.icons_size ?? 25)}
                @change=${(e) => this._valueChanged(e, 'icons_size')}
              ></ha-textfield>
              <ha-textfield
                label="Current Temperature Font Size"
                type="number"
                .value=${String(this._config.current_temp_size ?? 28)}
                @change=${(e) => this._valueChanged(e, 'current_temp_size')}
              ></ha-textfield>
            </div>

            <ha-textfield
              label="Custom icon path"
              .value=${this._config.icons || ''}
              @change=${(e) => this._valueChanged(e, 'icons')}
            ></ha-textfield>

            <ha-form
              .hass=${this.hass}
              .data=${languageData}
              .schema=${LANGUAGE_SCHEMA}
              .computeLabel=${this._computeLabel}
              @value-changed=${this._languageFormChanged}
            ></ha-form>
          </div>
        </div>

        <!-- Forecast Settings Page -->
        <div class="page-container ${this.currentPage === 'forecast' ? 'active' : ''}">
          <ha-form
            .hass=${this.hass}
            .data=${forecastData}
            .schema=${FORECAST_SCHEMA}
            .computeLabel=${this._computeLabel}
            @value-changed=${this._forecastFormChanged}
          ></ha-form>
        </div>

        <!-- Units Page -->
        <div class="page-container ${this.currentPage === 'units' ? 'active' : ''}">
          <ha-form
            .hass=${this.hass}
            .data=${unitsData}
            .schema=${UNITS_SCHEMA}
            .computeLabel=${this._computeLabel}
            @value-changed=${this._unitsFormChanged}
          ></ha-form>
        </div>

        <!-- Alternate Page -->
        <div class="page-container ${this.currentPage === 'alternate' ? 'active' : ''}">
          <h5>Alternative sensors for the main card attributes:</h5>
          <ha-form
            .data=${this._config}
            .schema=${ALT_SCHEMA}
            .hass=${this.hass}
            .computeLabel=${this._computeLabel}
            @value-changed=${this._altFormChanged}
          ></ha-form>
        </div>
      </div>
    `;
  }
}

customElements.define('htrn-weather-chart-card-editor', HTRNWeatherChartCardEditor);