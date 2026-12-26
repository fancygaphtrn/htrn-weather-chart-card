import locale from './locale.js';
import {
  cardinalDirectionsIcon,
  weatherIcons,
  weatherIconsDay,
  weatherIconsNight,
  WeatherEntityFeature,
  FORECAST_DEFAULTS
} from './const.js';
import {LitElement, html} from 'lit';
import './htrn-weather-chart-card-editor.js';
import {
  Chart, BarController, LineController, BarElement, LineElement, PointElement,
  CategoryScale, LinearScale, Tooltip
} from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { version } from '../package.json';
// register only what the card uses instead of every chart.js component
Chart.register(
  BarController, LineController, BarElement, LineElement, PointElement,
  CategoryScale, LinearScale, Tooltip, ChartDataLabels
);

// unit tables replace the duplicated nested if/else conversion chains.
// They also add kn, ft/s, kPa, mbar, psi, etc. so unknown units are no longer mislabelled.
const SPEED_TO_MS = { 'km/h': 1 / 3.6, 'm/s': 1, 'mph': 0.44704, 'kn': 0.514444, 'ft/s': 0.3048 };
const PRESSURE_TO_HPA = { 'hPa': 1, 'mbar': 1, 'cbar': 10, 'kPa': 10, 'Pa': 0.01, 'bar': 1000, 'mmHg': 1.33322, 'inHg': 33.8639, 'psi': 68.9476 };
const PRESSURE_DECIMALS = { 'hPa': 0, 'mbar': 0, 'mmHg': 0, 'Pa': 0, 'cbar': 1, 'kPa': 1, 'inHg': 2, 'psi': 2, 'bar': 3 };
// language aliases (HA uses nb for Norwegian, the README documents no).
const LANGUAGE_ALIASES = { 'no': 'nb', 'nn': 'nb' };
// compass label -> bearing, so string bearings reuse the numeric arrow/label logic
const COMPASS_TO_DEGREES = {
  N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5,
  S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5
};

class HTRNWeatherChartCard extends LitElement {

static getConfigElement() {
  return document.createElement("htrn-weather-chart-card-editor");
}

static getStubConfig(hass, unusedEntities, allEntities) {
  let entity = unusedEntities.find((eid) => eid.split(".")[0] === "weather");
  if (!entity) {
    entity = allEntities.find((eid) => eid.split(".")[0] === "weather");
  }
  return {
    entity,
    show_main: true,
    show_temperature: true,
    show_current_condition: true,
    show_attributes: true,
    show_time: false,
    show_time_seconds: false,
    show_day: false,
    show_date: false,
    show_humidity: true,
    show_pressure: true,
    show_wind_direction: true,
    show_wind_speed: true,
    show_sun: true,
    show_feels_like: false,
    show_dew_point: false,
    show_wind_gust_speed: false,
    show_visibility: false,
    show_last_changed: false,
    show_uv_index: false,
    use_12hour_format: false,
    icons_size: 25,
    animated_icons: false,
    icon_style: 'style1',
    autoscroll: false,
    forecast: {
      precipitation_type: 'rainfall',
      show_probability: false,
      show_descriptions: false,
      description_type: 'detailed',
      // numbers, not strings (string + 20 concatenated in measureCard)
      labels_font_size: 11,
      precip_bar_size: 100,
      style: 'style1',
      show_wind_forecast: true,
      condition_icons: true,
      round_temp: false,
      type: 'daily',
      number_of_forecasts: 0,
      disable_animation: false,
    },
  };
}

  static get properties() {
    return {
      _hass: {},
      config: {},
      language: {},
      sun: {type: Object},
      weather: {type: Object},
      temperature: {type: Object},
      humidity: {type: Object},
      pressure: {type: Object},
      windSpeed: {type: Object},
      option1: {type: Object},
      option2: {type: Object},
      option3: {type: Object},
      windDirection: {type: Number},
      // forecastChart is now a plain instance field; assigning it no longer triggers a re-render
      forecastItems: {type: Number},
      forecasts: { type: Array },
      activeForecastDescription: { type: String },
      forecastTooltipStyle: { type: String }
    };
  }

setConfig(config) {
  const cardConfig = {
    icons_size: 25,
    animated_icons: false,
    icon_style: 'style1',
    current_temp_size: 28,
    time_size: 26,
    day_date_size: 15,
    show_feels_like: false,
    show_dew_point: false,
    show_wind_gust_speed: false,
    show_visibility: false,
    show_uv_index: false,
    show_last_changed: false,
    show_description: false,
    ...config,
    forecast: {
      precipitation_type: 'rainfall',
      show_probability: false,
      show_descriptions: false,
      description_type: 'detailed',
      labels_font_size: 11,
      chart_height: 180,
      precip_bar_size: 100,
      style: 'style1',
      temperature1_color: 'rgba(255, 152, 0, 1.0)',
      temperature2_color: 'rgba(68, 115, 158, 1.0)',
      precipitation_color: 'rgba(132, 209, 253, 1.0)',
      condition_icons: true,
      show_wind_forecast: true,
      round_temp: false,
      type: 'daily',
      number_of_forecasts: 0,
      '12hourformat': false,
      ...config.forecast,
    },
    units: {
      // no forced 'hPa' default. Without a configured unit the card now follows
      // the weather entity (HA's unit system), as the README documents (default: none).
      ...config.units,
    }
  };

  // coerce numeric options. The visual editor and getStubConfig stored strings,
  // and "11" + 20 === "1120" broke the auto item count in measureCard().
  const numericDefaults = FORECAST_DEFAULTS;
  Object.keys(numericDefaults).forEach((key) => {
    const raw = cardConfig.forecast[key];
    const num = (raw === '' || raw === null || raw === undefined) ? NaN : Number(raw);
    cardConfig.forecast[key] = isNaN(num) ? numericDefaults[key] : num;
  });

  // top-level sizes are interpolated into CSS, so make sure they are numbers
  const topLevelNumeric = { icons_size: 25, current_temp_size: 28, time_size: 26, day_date_size: 15 };
  Object.keys(topLevelNumeric).forEach((key) => {
    const num = Number(cardConfig[key]);
    cardConfig[key] = (cardConfig[key] === '' || cardConfig[key] === null || isNaN(num)) ? topLevelNumeric[key] : num;
  });

  cardConfig.units.speed = config.speed ? config.speed : cardConfig.units.speed;

  const scriptUrl = new URL('./', import.meta.url).href;
  this.baseIconPath = cardConfig.icon_style === 'style2' ?
    scriptUrl+'icons2/':
    scriptUrl+'icons/' ;

  this.config = cardConfig;
  if (!config.entity) {
    throw new Error('Please, define entity in the card config');
  }
}

set hass(hass) {
  // detect theme switches so the chart colours can be refreshed
  const previousHass = this._hass;
  const themeChanged = Boolean(previousHass) &&
    (previousHass.themes !== hass.themes || previousHass.selectedTheme !== hass.selectedTheme);
  this._hass = hass;
  this.language = this.config.locale || hass.selectedLanguage || hass.language;
  this.sun = 'sun.sun' in hass.states ? hass.states['sun.sun'] : null;
  this.weather = this.config.entity in hass.states
    ? hass.states[this.config.entity]
    : null;
  if (!this.weather || this.weather.state == "unavailable") {
    this.weather = null;
  }

  // units are now derived AFTER this.weather is refreshed. Previously they were
  // computed from the previous update's weather object (one update stale, undefined on first run).
  const attrs = this.weather ? this.weather.attributes : {};
  const srcSpeed = attrs.wind_speed_unit;
  const wantSpeed = this.config.units.speed || srcSpeed;
  const canConvertSpeed = wantSpeed === srcSpeed ||
    (SPEED_TO_MS[srcSpeed] && (wantSpeed === 'Bft' || SPEED_TO_MS[wantSpeed]));
  this.unitSpeed = canConvertSpeed ? wantSpeed : srcSpeed;
  const srcPressure = attrs.pressure_unit;
  const wantPressure = this.config.units.pressure || srcPressure;
  const canConvertPressure = wantPressure === srcPressure ||
    (PRESSURE_TO_HPA[srcPressure] && PRESSURE_TO_HPA[wantPressure]);
  this.unitPressure = canConvertPressure ? wantPressure : srcPressure;
  this.unitVisibility = this.config.units.visibility ? this.config.units.visibility : attrs.visibility_unit;

  if (this.weather) {
    // a configured sensor that is missing no longer throws; it falls back to the weather attribute.
    this.temperature = this._sensorState(hass, this.config.temp, attrs.temperature);
    this.humidity = this._sensorState(hass, this.config.humid, attrs.humidity);
    this.pressure = this._sensorState(hass, this.config.press, attrs.pressure);
    this.uv_index = this._sensorState(hass, this.config.uv, attrs.uv_index);
    this.windSpeed = this._sensorState(hass, this.config.windspeed, attrs.wind_speed);
    this.dew_point = this._sensorState(hass, this.config.dew_point, attrs.dew_point);
    this.wind_gust_speed = this._sensorState(hass, this.config.wind_gust_speed, attrs.wind_gust_speed);
    this.visibility = this._sensorState(hass, this.config.visibility, attrs.visibility);

    // ignore unavailable/unknown wind direction sensors (parseFloat gives NaN) and use the weather attribute
    if (this.config.winddir && hass.states[this.config.winddir] && !isNaN(parseFloat(hass.states[this.config.winddir].state))) {
      this.windDirection = parseFloat(hass.states[this.config.winddir].state);
    } else {
      this.windDirection = attrs.wind_bearing;
    }

    this.feels_like = this._sensorState(hass, this.config.feels_like, attrs.apparent_temperature);

    // guard the description sensor's forecast attribute instead of assuming it exists.
    //const descEntity = this.config.description ? hass.states[this.config.description] : null;
    //const descForecast = descEntity && descEntity.attributes ? descEntity.attributes.forecast : null;
    //this.description = descForecast && descForecast[0] && descForecast[0].detailed_description
    //  ? descForecast[0].detailed_description
    //  : attrs.description;

    this.option1 = this.config.option1 in hass.states ? hass.states[this.config.option1] : null;
    this.option2 = this.config.option2 in hass.states ? hass.states[this.config.option2] : null;
    this.option3 = this.config.option3 in hass.states ? hass.states[this.config.option3] : null;
  }

  if (this.weather && !this.forecastSubscriber) {
    this.subscribeForecastEvents();
  }
  if (themeChanged && this.forecasts) {
    // HA applies the new theme variables slightly after the hass update
    clearTimeout(this._themeTimer);
    this._themeTimer = setTimeout(() => this._scheduleDraw(), 250);
  }
}

// returns the state of a configured sensor entity, or the fallback when it is
// not configured or does not exist.
_sensorState(hass, entityId, fallback) {
  // unavailable/unknown sensors fall back to the weather attribute instead of showing NaN
  if (entityId && hass.states[entityId]) {
    const state = hass.states[entityId].state;
    if (state !== 'unavailable' && state !== 'unknown') {
      return state;
    }
  }
  return fallback;
}

// only re-render when something this card displays has changed. _hass changes on
// every state change anywhere in Home Assistant, which re-rendered the whole card each time.
shouldUpdate(changedProps) {
  if (changedProps.size !== 1 || !changedProps.has('_hass')) {
    return true;
  }
  const oldHass = changedProps.get('_hass');
  const newHass = this._hass;
  if (!oldHass || !newHass || !this.config) {
    return true;
  }
  if (this.config.show_last_changed) {
    return true;
  }
  if (oldHass.config !== newHass.config ||
      oldHass.language !== newHass.language ||
      oldHass.selectedLanguage !== newHass.selectedLanguage) {
    return true;
  }
  const c = this.config;
  const ids = ['sun.sun', c.entity, c.temp, c.humid, c.press, c.uv, c.windspeed, c.winddir,
    c.dew_point, c.wind_gust_speed, c.visibility, c.feels_like, c.description,
    c.option1, c.option2, c.option3];
  return ids.some((id) => id && oldHass.states[id] !== newHass.states[id]);
}

subscribeForecastEvents() {
  // do not retry endlessly after a failed subscription (reset when entity/type changes)
  if (this._subscribeFailed) {
    return;
  }
  // fall back to a forecast type the entity supports
  if (this.weather && typeof this.weather.attributes.supported_features === 'number') {
    const featureByType = {
      daily: WeatherEntityFeature.FORECAST_DAILY,
      hourly: WeatherEntityFeature.FORECAST_HOURLY,
      twice_daily: WeatherEntityFeature.FORECAST_TWICE_DAILY,
    };
    const supported = (type) => (this.weather.attributes.supported_features & featureByType[type]) !== 0;
    if (!supported(this.config.forecast.type)) {
      const fallback = ['daily', 'hourly', 'twice_daily'].find(supported);
      if (fallback) {
        console.warn(`htrn-weather-chart-card: ${this.config.entity} does not support '${this.config.forecast.type}' forecasts, using '${fallback}'`);
        this.config.forecast.type = fallback;
      }
    }
  }

  const callback = (event) => {
    this.forecasts = event.forecast;
    if (this._showForecastDescriptions()) {
      this._fetchExtraForecasts();
    }
    this.requestUpdate();
    this._scheduleDraw();
  };

  this.forecastSubscriber = this._hass.connection.subscribeMessage(callback, {
    type: "weather/subscribe_forecast",
    forecast_type: this.config.forecast.type,
    entity_id: this.config.entity,
  });
  // surface subscription failures (e.g. forecast type not supported by the entity)
  // instead of leaving an unhandled promise rejection.
  const subscription = this.forecastSubscriber;
  subscription.catch((err) => {
    console.error(`htrn-weather-chart-card: forecast subscription failed for ${this.config.entity} (${this.config.forecast.type})`, err);
    if (this.forecastSubscriber === subscription) {
      this.forecastSubscriber = null;
      this._subscribeFailed = true;
    }
  });
}

  _forecastExtraKey() {
    if (!this.config || !this._hass || !this.config.entity) {
      return null;
    }
    const type = this.config.forecast.type;
    if (type !== 'hourly' && type !== 'twice_daily') {
      return null;
    }
    return `${this.config.entity}|${type}`;
  }

  _showForecastDescriptions() {
    const forecast = this.config?.forecast || {};
    return forecast.show_descriptions === true ||
      forecast.show_forecast_descriptions === true ||
      forecast.show_description === true;
  }

  _forecastDescriptionType() {
    const forecast = this.config?.forecast || {};
    return forecast.description_type || forecast.forecast_description_type || 'detailed';
  }

  _showForecastTooltip(event, description) {
    if (!description || event.pointerType === 'touch') {
      return;
    }

    const card = this.shadowRoot.querySelector('ha-card');
    if (!card) {
      return;
    }

    const cardRect = card.getBoundingClientRect();
    const itemRect = event.currentTarget.getBoundingClientRect();
    const left = Math.max(0, cardRect.left + 16);
    const right = Math.min(window.innerWidth, cardRect.right - 16);
    const width = Math.max(0, right - left);
    const above = itemRect.top > window.innerHeight * 0.45;
    const top = above ? itemRect.top - 8 : itemRect.bottom + 8;

    this.activeForecastDescription = description;
    this.forecastTooltipStyle = `left:${left}px;top:${top}px;width:${width}px;transform:translateY(${above ? '-100%' : '0'})`;
  }

  _hideForecastTooltip(event) {
    if (event?.pointerType === 'touch') {
      return;
    }
    if (this.activeForecastDescription) {
      this.activeForecastDescription = '';
    }
  }

  _toggleForecastTooltip(event, description) {
    if (!description) {
      return;
    }
    event.stopPropagation();
    if (this.activeForecastDescription === description) {
      this._hideForecastTooltip();
      return;
    }

    const pointerEvent = {
      currentTarget: event.currentTarget,
      pointerType: 'mouse',
    };
    this._showForecastTooltip(pointerEvent, description);
    event.currentTarget.focus();
  }

  async _fetchExtraForecasts() {
    const key = this._forecastExtraKey();
    if (!key) {
      this.extraForecasts = [];
      return;
    }
    if (this._extraForecastKey === key && this.extraForecasts !== undefined) {
      return;
    }
    this._extraForecastKey = key;

    try {
      const response = await this._hass.callWS({
        type: 'call_service',
        domain: 'nws',
        service: 'get_forecasts_extra',
        service_data: { type: this.config.forecast.type },
        target: { entity_id: this.config.entity },
        return_response: true,
      });

      const payload = response?.response || response;
      const entityData = payload?.[this.config.entity];
      const list = entityData?.forecast || payload?.forecast;
      this.extraForecasts = Array.isArray(list) ? list : [];
      
      this.description = this.extraForecasts && this.extraForecasts[0].detailed_description
      ? this.extraForecasts[0].detailed_description
      : '';

      this.requestUpdate();
    } catch (err) {
      this.extraForecasts = [];
      console.warn(`htrn-weather-chart-card: unable to get NWS extra forecasts for ${this.config.entity}`, err);
    }
  }

  _getExtraForecast(item, index) {
    if (!Array.isArray(this.extraForecasts) || !this.extraForecasts.length) {
      return null;
    }

    const itemTime = item?.datetime ? new Date(item.datetime).getTime() : NaN;
    const exact = !Number.isNaN(itemTime)
      ? this.extraForecasts.find((extra) => {
          if (!extra?.datetime) return false;
          const extraTime = new Date(extra.datetime).getTime();
          if (extraTime !== itemTime) return false;
          if (typeof item.is_daytime === 'boolean' && typeof extra.is_daytime === 'boolean') {
            return extra.is_daytime === item.is_daytime;
          }
          return true;
        })
      : null;

    return exact || this.extraForecasts[index] || null;
  }

// unsubscribe and clear the stored promise so the card can resubscribe later.
// Previously the promise was kept, so after a disconnect/reconnect (edit mode, view change)
// set hass() saw a truthy subscriber and never resubscribed, leaving the forecast stale.
_unsubscribeForecast() {
  const sub = this.forecastSubscriber;
  this.forecastSubscriber = null;
  this._subscribeFailed = false;
  if (sub) {
    Promise.resolve(sub).then((unsub) => {
      if (typeof unsub === 'function') {
        unsub();
      }
    }).catch(() => {});
  }
}

  supportsFeature(feature) {
    return (this.weather.attributes.supported_features & feature) !== 0;
  }

  constructor() {
    super();
    this.resizeObserver = null;
    this.resizeInitialized = false;
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.resizeInitialized) {
      this.delayedAttachResizeObserver();
    }
    // restore everything disconnectedCallback tears down.
    if (this._hass && this.weather && !this.forecastSubscriber) {
      this.subscribeForecastEvents();
    }
    if (this.config && this.config.autoscroll) {
      this.autoscroll();
    }
    this._startClock();
  }

  // a single clock timer, started/stopped here instead of a new setInterval on every render.
  _startClock() {
    if (!this._clockFn) {
      return;
    }
    // tick every second only when seconds are shown, otherwise every 5 seconds is enough
    const interval = this.config && this.config.show_time_seconds === true ? 1000 : 5000;
    if (this._clockTimer && this._clockInterval !== interval) {
      this._stopClock();
    }
    if (!this._clockTimer) {
      this._clockInterval = interval;
      this._clockTimer = setInterval(() => this._clockFn(), interval);
    }
  }

  // coalesce several redraw requests (resize, forecast event, config change) into one frame
  _scheduleDraw() {
    if (this._drawFrame) {
      return;
    }
    this._drawFrame = requestAnimationFrame(() => {
      this._drawFrame = null;
      this.drawChart();
    });
  }

  // explicit 12/24h setting wins, otherwise follow the Home Assistant profile setting
  _use12h() {
    if (typeof this.config.use_12hour_format === 'boolean') {
      return this.config.use_12hour_format;
    }
    const fmt = this._hass && this._hass.locale ? this._hass.locale.time_format : undefined;
    if (fmt === '12') {
      return true;
    }
    if (fmt === '24') {
      return false;
    }
    return undefined;
  }

  // use the HA server time zone when the profile is set to "server time", else the browser's
  _timeZone() {
    const loc = this._hass && this._hass.locale;
    return loc && loc.time_zone === 'server' && this._hass.config ? this._hass.config.time_zone : undefined;
  }

  _stopClock() {
    if (this._clockTimer) {
      clearInterval(this._clockTimer);
      this._clockTimer = null;
    }
  }

  delayedAttachResizeObserver() {
    setTimeout(() => {
      this.attachResizeObserver();
      this.resizeInitialized = true;
    }, 0);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.detachResizeObserver();
    // clear the subscription (see _unsubscribeForecast) and stop the timers.
    this._unsubscribeForecast();
    this.cancelAutoscroll();
    this._stopClock();
    if (this._drawFrame) {
      cancelAnimationFrame(this._drawFrame);
      this._drawFrame = null;
    }
    clearTimeout(this._themeTimer);
  }

  attachResizeObserver() {
    // throttle to one measure per animation frame; every resize tick used to
    // destroy and rebuild the chart.
    this.resizeObserver = new ResizeObserver(() => {
      if (this._resizeFrame) {
        cancelAnimationFrame(this._resizeFrame);
      }
      this._resizeFrame = requestAnimationFrame(() => {
        this._resizeFrame = null;
        this.measureCard();
      });
    });
    const card = this.shadowRoot.querySelector('ha-card');
    if (card) {
      this.resizeObserver.observe(card);
      this._observedCard = card;
    }
  }

  detachResizeObserver() {
    if (this._resizeFrame) {
      cancelAnimationFrame(this._resizeFrame);
      this._resizeFrame = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
      this.resizeInitialized = false;
      this._observedCard = null;
    }
  }

measureCard() {
  const hacard = this.shadowRoot.querySelector('ha-card');
  // ha-card does not exist before the first full render, and has no width while hidden.
  if (!hacard || hacard.offsetWidth === 0) {
    return;
  }
  const card = hacard.querySelector('.forecast-container');
  const fontSize = this.config.forecast.labels_font_size;
  const numberOfForecasts = this.config.forecast.number_of_forecasts || 0;

  if (!card) {
    return;
  }

  const chartContainer      = this.shadowRoot.querySelector('.chart-container');
  const conditionsContainer = this.shadowRoot.querySelector('.conditions');
  const windContainer       = this.shadowRoot.querySelector('.wind-details');

  // measured on ha-card (minus its 16px padding on each side). The forecast container's own
  // width is overridden below, so measuring it made the layout stick once it had scrolled.
  const availableWidth = hacard.offsetWidth - 32;

  const resetWidths = () => {
    card.style.width = '';
    card.style.overflowX = '';
    [chartContainer, conditionsContainer, windContainer].forEach((el) => {
      if (el) {
        el.style.width = '';
      }
    });
  };

  if (numberOfForecasts > 0) {
    this.forecastItems = numberOfForecasts;
    if (this.forecasts) {
      const newWidth = (fontSize * 3) * Math.min(this.forecasts.length + 1, this.forecastItems);
      if (newWidth >= availableWidth) {
        card.style.width     = `${newWidth}px`;
        card.style.overflowX = 'scroll';
        if (chartContainer) {
          chartContainer.style.width = `${newWidth}px`;
        }
        if (conditionsContainer) {
          conditionsContainer.style.width = `${newWidth - 20}px`;
        }
        if (windContainer) {
          windContainer.style.width = `${newWidth - 20}px`;
        }
      } else {
        resetWidths();
      }
    }
  } else {
    resetWidths();
    this.forecastItems = Math.max(1, Math.round(availableWidth / (fontSize + 20) - 1));
  }
  this._scheduleDraw();
}
ll(str) {
  const selectedLocale = this.config.locale || this.language || 'en';
  // unknown language codes (en-GB, pt-BR, zh-Hans, tr ...) used to throw a TypeError.
  // Fall back to the base language, then English.
  const baseLocale = String(selectedLocale).split('-')[0];
  const dictionary = locale[selectedLocale]
    || locale[LANGUAGE_ALIASES[selectedLocale]]
    || locale[baseLocale]
    || locale[LANGUAGE_ALIASES[baseLocale]]
    || locale.en;
  return dictionary[str] || locale.en[str] || str;
}

getCardSize() {
  // masonry rows are ~50px; estimate from what the card actually shows
  let height = (this.config && this.config.forecast ? this.config.forecast.chart_height : 180) + 40;
  if (this.config) {
    if (this.config.show_main !== false) {
      height += 70;
    }
    if (this.config.show_attributes !== false) {
      height += 80;
    }
    if (this.config.forecast.condition_icons !== false) {
      height += 35;
    }
    if (this.config.forecast.show_wind_forecast !== false) {
      height += 25;
    }
  }
  return Math.max(1, Math.round(height / 50));
}

// sizing hints for the sections dashboard layout (getCardSize only serves masonry).
getGridOptions() {
  return {
    columns: 12,
    rows: 'auto',
    min_columns: 6,
  };
}

getUnit(unit) {
  return this._hass.config.unit_system[unit] || '';
}

getWeatherIcon(condition, sun) {
  if (this.config.animated_icons === true) {
    const iconName = sun === 'below_horizon' ? weatherIconsNight[condition] : weatherIconsDay[condition];
    return `${this.baseIconPath}${iconName}.svg`;
  } else if (this.config.icons) {
    const iconName = sun === 'below_horizon' ? weatherIconsNight[condition] : weatherIconsDay[condition];
    return `${this.config.icons}${iconName}.svg`;
  }
  return weatherIcons[condition];
}

// converts a numeric bearing, a numeric string or a compass label (N, NNE ...) to degrees
_bearingToDegrees(deg) {
  if (typeof deg === 'string') {
    const trimmed = deg.trim();
    if (trimmed !== '' && !isNaN(Number(trimmed))) {
      return Number(trimmed);
    }
    const key = trimmed.toUpperCase();
    return key in COMPASS_TO_DEGREES ? COMPASS_TO_DEGREES[key] : NaN;
  }
  return typeof deg === 'number' ? deg : NaN;
}

getWindDirIcon(deg) {
  const degrees = this._bearingToDegrees(deg);
  if (isNaN(degrees)) {
    return 'help-circle';
  }
  const normalized = ((degrees % 360) + 360) % 360;
  return cardinalDirectionsIcon[Math.floor((normalized + 22.5) / 45)];
}

getWindDir(deg) {
  const degrees = this._bearingToDegrees(deg);
  if (isNaN(degrees) || (typeof deg === 'string' && isNaN(Number(deg)))) {
    return deg;
  }
  const normalized = ((degrees % 360) + 360) % 360;
  return this.ll('cardinalDirections')[Math.floor((normalized + 11.25) / 22.5) % 16];
}

calculateBeaufortScale(windSpeed, fromUnit) {
  // takes the source unit and no longer throws (an exception here broke the whole render
  // for knots, ft/s, etc.). Returns undefined when the unit is unknown.
  const unit = fromUnit || (this.weather && this.weather.attributes.wind_speed_unit);
  const factor = SPEED_TO_MS[unit];
  if (typeof factor !== 'number') {
    return undefined;
  }
  const conversionFactor = factor * 3.6;

  const windSpeedInKmPerHour = windSpeed * conversionFactor;

  if (windSpeedInKmPerHour < 1) return 0;
  else if (windSpeedInKmPerHour < 6) return 1;
  else if (windSpeedInKmPerHour < 12) return 2;
  else if (windSpeedInKmPerHour < 20) return 3;
  else if (windSpeedInKmPerHour < 29) return 4;
  else if (windSpeedInKmPerHour < 39) return 5;
  else if (windSpeedInKmPerHour < 50) return 6;
  else if (windSpeedInKmPerHour < 62) return 7;
  else if (windSpeedInKmPerHour < 75) return 8;
  else if (windSpeedInKmPerHour < 89) return 9;
  else if (windSpeedInKmPerHour < 103) return 10;
  else if (windSpeedInKmPerHour < 118) return 11;
  else return 12;
}

// single speed/pressure conversion helpers used by the attributes and wind forecast.
convertSpeed(value, fromUnit, toUnit) {
  if (value === undefined || value === null) {
    return undefined;
  }
  const n = Number(value);
  if (isNaN(n)) {
    return value;
  }
  if (!toUnit || toUnit === fromUnit) {
    return Math.round(n);
  }
  if (toUnit === 'Bft') {
    return this.calculateBeaufortScale(n, fromUnit);
  }
  const from = SPEED_TO_MS[fromUnit];
  const to = SPEED_TO_MS[toUnit];
  if (!from || !to) {
    return Math.round(n);
  }
  return Math.round(n * from / to);
}

convertPressure(value, fromUnit, toUnit) {
  if (value === undefined || value === null) {
    return undefined;
  }
  const n = Number(value);
  if (isNaN(n)) {
    return value;
  }
  const target = toUnit || fromUnit;
  const from = PRESSURE_TO_HPA[fromUnit];
  const to = PRESSURE_TO_HPA[target];
  const result = (target === fromUnit || !from || !to) ? n : n * from / to;
  const decimals = PRESSURE_DECIMALS[target];
  return decimals === undefined ? result : result.toFixed(decimals);
}

// show the unit as given when the locale file has no label for it (kn, kPa, psi ...).
unitLabel(unit) {
  return this.ll('units')[unit] || unit || '';
}

// forecasts actually displayed. Filtering (autoscroll) now happens BEFORE slicing and is
// shared by the chart, condition icons and wind row. Before, the chart skipped old items but
// the icons/wind rows and the label callbacks (data.forecast[dataIndex]) did not, so with
// autoscroll the probability/precipitation labels and tooltips pointed at the wrong period.
_displayForecasts() {
  let list = this.forecasts ? this.forecasts.slice() : [];
  if (this.config.autoscroll) {
    const cutoff = (this.config.forecast.type === 'hourly' ? 1 : 24) * 60 * 60 * 1000;
    const now = new Date();
    list = list.filter((d) => now - new Date(d.datetime) <= cutoff);
  }
  return list.slice(0, this.forecastItems);
}

async firstUpdated(changedProperties) {
  super.firstUpdated(changedProperties);
  this.measureCard();
  await new Promise(resolve => setTimeout(resolve, 0));
  this._scheduleDraw();

  if (this.config.autoscroll) {
    this.autoscroll();
  }
}


async updated(changedProperties) {
  // the clock element only exists after render; fill it now instead of waiting for the next tick
  if (this.config && this.config.show_time && this._clockFn) {
    this._clockFn();
  }
  await this.updateComplete;

  if (changedProperties.has('config')) {
    const oldConfig = changedProperties.get('config');

    const entityChanged = oldConfig && this.config.entity !== oldConfig.entity;
    const forecastTypeChanged = oldConfig && this.config.forecast.type !== oldConfig.forecast.type;
    const autoscrollChanged = oldConfig && this.config.autoscroll !== oldConfig.autoscroll;
    const descriptionsChanged = oldConfig &&
      (this._showForecastDescriptions() !== (
        oldConfig.forecast?.show_descriptions === true ||
        oldConfig.forecast?.show_forecast_descriptions === true ||
        oldConfig.forecast?.show_description === true
      ) ||
        this._forecastDescriptionType() !== (
          oldConfig.forecast?.description_type ||
          oldConfig.forecast?.forecast_description_type ||
          'detailed'
        ));

    if (entityChanged || forecastTypeChanged) {
      // forecastSubscriber is a Promise, so the old typeof === 'function' check never
      // unsubscribed and the old subscription kept running alongside the new one.
      this._unsubscribeForecast();
      this.subscribeForecastEvents();
    }

    if (descriptionsChanged) {
      this._extraForecastKey = null;
      this.extraForecasts = [];
      if (this._showForecastDescriptions()) {
        this._fetchExtraForecasts();
      }
    }

    if (this.forecasts && this.forecasts.length) {
      this._scheduleDraw();
    }

    if (autoscrollChanged) {
      // condition was inverted (turning autoscroll on cancelled it, off started it).
      if (this.config.autoscroll) {
        this.autoscroll();
      } else {
        this.cancelAutoscroll();
      }
    }
  }

  if (changedProperties.has('weather')) {
    this.updateChart();
  }

  // ha-card is replaced when the entity goes unavailable and returns; re-observe the new node.
  const haCard = this.shadowRoot.querySelector('ha-card');
  if (this.resizeObserver && haCard && haCard !== this._observedCard) {
    this.resizeObserver.disconnect();
    this.resizeObserver.observe(haCard);
    this._observedCard = haCard;
  }
}

autoscroll() {
  if (this.autoscrollTimeout) {
    // Autscroll already set, nothing to do
    return;
  }

  const updateChartOncePerHour = () => {
    const now = new Date();
    const nextHour = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        now.getHours()+1
    );
    this.autoscrollTimeout = setTimeout(() => {
      this.autoscrollTimeout = null;
      // redraw instead of updateChart(); updateChart left the label/tooltip callbacks
      // pointing at the previous hour's data.
      this._scheduleDraw();
      updateChartOncePerHour();
    }, nextHour - now);
  };

  updateChartOncePerHour();
}

cancelAutoscroll() {
  if (this.autoscrollTimeout) {
    clearTimeout(this.autoscrollTimeout);
    // clear the handle so autoscroll() can be started again.
    this.autoscrollTimeout = null;
  }
}

drawChart({ config, language, weather, forecastItems } = this) {
  if (!this.forecasts || !this.forecasts.length) {
    return [];
  }

  const chartCanvas = this.renderRoot && this.renderRoot.querySelector('#forecastChart');
  if (!chartCanvas) {
    console.error('Canvas element not found:', this.renderRoot);
    return;
  }

  if (this.forecastChart) {
    this.forecastChart.destroy();
  }
  var tempUnit = (weather && weather.attributes.temperature_unit) || this._hass.config.unit_system.temperature;
  var lengthUnit = this._hass.config.unit_system.length;
  
  var probabilityUnit = '%';
  // use the entity's precipitation unit; only guess from the length unit when it is missing
  var precipUnitRaw = (weather && weather.attributes.precipitation_unit) || (lengthUnit === 'km' ? 'mm' : 'in');
  var precipUnit = this.ll('units')[precipUnitRaw] || precipUnitRaw;
  
  const data = this.computeForecastData();
  const allTemps = data.tempHigh.concat(data.tempLow).filter((v) => v != null);

  var style = getComputedStyle(document.body);
  var backgroundColor = style.getPropertyValue('--card-background-color');
  var textColor = style.getPropertyValue('--primary-text-color');
  var dividerColor = style.getPropertyValue('--divider-color');
  const canvas = this.renderRoot.querySelector('#forecastChart');
  if (!canvas) {
    requestAnimationFrame(() => this.drawChart());
    return;
  }

  const ctx = canvas.getContext('2d');
  // accessible summary of the chart for screen readers
  if (allTemps.length) {
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `${this.ll('tempLo')} ${Math.min(...allTemps)}${tempUnit} - ${this.ll('tempHi')} ${Math.max(...allTemps)}${tempUnit}`);
  }

  let precipMax;

  if (config.forecast.precipitation_type === 'probability') {
    precipMax = 100;
  } else {
    if (config.forecast.type === 'hourly') {
      precipMax = precipUnitRaw === 'in' ? 1 : (precipUnitRaw === 'cm' ? 0.4 : 4);
    } else {
      precipMax = precipUnitRaw === 'in' ? 1 : (precipUnitRaw === 'cm' ? 2 : 20);
    }
  }

  // chart.js globals are no longer mutated (they leaked into other cards using chart.js);
  // the same values are passed as per-chart options below.
  const hour12 = this._use12h();
  const timeZone = this._timeZone();

  var datasets = [
    {
      label: this.ll('tempHi'),
      type: 'line',
      data: data.tempHigh,
      spanGaps: true,
      yAxisID: 'TempAxis',
      borderColor: config.forecast.temperature1_color,
      backgroundColor: config.forecast.temperature1_color,
    },
    {
      label: this.ll('tempLo'),
      type: 'line',
      data: data.tempLow,
      spanGaps: true,
      yAxisID: 'TempAxis',
      borderColor: config.forecast.temperature2_color,
      backgroundColor: config.forecast.temperature2_color,
    },
    {
      label: this.ll('precip'),
      type: 'bar',
      data: data.precip,
      yAxisID: 'PrecipAxis',
      borderColor: config.forecast.precipitation_color,
      backgroundColor: config.forecast.precipitation_color,
      barPercentage: config.forecast.precip_bar_size / 100,
      categoryPercentage: 1.0,
      datalabels: {
        display: function (context) {
          // return a real boolean instead of the string 'true'
          return context.dataset.data[context.dataIndex] > 0;
        },
      formatter: function (value, context) {
        const precipitationType = config.forecast.precipitation_type;

        //const rainfall = context.dataset.data[context.dataIndex];
        const rainfall = data.forecast[context.dataIndex].precipitation;
        const probability = data.forecast[context.dataIndex].precipitation_probability;

        let formattedValue;
        if (precipitationType === 'rainfall') {
          if (typeof rainfall !== 'number') {
            return '';
          }
          if (probability !== undefined && probability !== null && config.forecast.show_probability) {
            formattedValue = `${rainfall > 9 ? Math.round(rainfall) : rainfall.toFixed(1)}${precipUnit}\n${Math.round(probability)}${probabilityUnit}`;
          } else {
            formattedValue = `${rainfall > 9 ? Math.round(rainfall) : rainfall.toFixed(1)}${precipUnit}`;
          }
        } else {
          if (rainfall !== undefined && rainfall !== null && rainfall > 0 && config.forecast.show_probability) {
            if (rainfall > 9) {
              formattedValue = Math.round(rainfall);
            } else if (rainfall >= 1){
              formattedValue = rainfall.toFixed(1);
            } else {
              formattedValue = rainfall.toFixed(2).replace(/^0\./, '.');
            }
            formattedValue = `${formattedValue}${precipUnit}\n${Math.round(probability)}${probabilityUnit}`;
          } else {
            formattedValue = `${Math.round(probability)}${probabilityUnit}`;
          }
        }


        formattedValue = formattedValue.replace('\n', '\n\n');

        return formattedValue;
      },
        //textAlign: 'center',
        //textBaseline: 'middle',
        align: 'top',
        anchor: 'start',
        offset: -10,
      },
    },
  ];

  if (config.forecast.style === 'style2') {
    datasets[0].datalabels = {
      display: function (context) {
        return context.dataset.data[context.dataIndex] !== null && context.dataset.data[context.dataIndex] !== undefined;
      },
      formatter: function (value, context) {
        return context.dataset.data[context.dataIndex] + '°';
      },
      align: 'top',
      anchor: 'center',
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      color: config.forecast.chart_text_color || config.forecast.temperature1_color,
      font: {
        size: parseInt(config.forecast.labels_font_size) + 1,
        lineHeight: 0.7,
      },
    };

    datasets[1].datalabels = {
      display: function (context) {
        return context.dataset.data[context.dataIndex] !== null && context.dataset.data[context.dataIndex] !== undefined;
      },
      formatter: function (value, context) {
        return context.dataset.data[context.dataIndex] + '°';
      },
      align: 'bottom',
      anchor: 'center',
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      color: config.forecast.chart_text_color || config.forecast.temperature2_color,
      font: {
        size: parseInt(config.forecast.labels_font_size) + 1,
        lineHeight: 0.7,
      },
    };
  }

  this.forecastChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: data.dateTime,
      datasets: datasets,
    },
    options: {
      maintainAspectRatio: false,
      color: textColor,
      elements: {
        line: { fill: false, tension: 0.3, borderWidth: 1.5 },
        point: { radius: 2, hitRadius: 10 },
      },
      animation: config.forecast.disable_animation === true ? { duration: 0 } : {},
      layout: {
        autoPadding: false,
        padding: {
          left: 10,
          right: 10,
          bottom: 10
        },
      },
      scales: {
        x: {
          position: 'top',
          border: {
            width: 0,
          },
          grid: {
            drawTicks: false,
            color: dividerColor,
          },
          ticks: {
              maxRotation: 0,
              color: config.forecast.chart_datetime_color || textColor,
              padding: config.forecast.precipitation_type === 'rainfall' && config.forecast.show_probability && config.forecast.type !== 'hourly' ? 4 : 10,
              callback: function (value, index, values) {
                  var datetime = this.getLabelForValue(value);
                  var dateObj = new Date(datetime);
        
                  var timeFormatOptions = {
                      hour12: hour12,
                      hour: 'numeric',
                      timeZone: timeZone
                  };

                  var time = dateObj.toLocaleTimeString(language, timeFormatOptions);

                  //if (dateObj.getHours() === 0 && dateObj.getMinutes() === 0 && config.forecast.type === 'hourly') {
                  if (config.forecast.type === 'hourly') {
                      var date = dateObj.toLocaleString(language, { weekday: 'short', timeZone: timeZone }).toUpperCase();
                      time = time.replace('a.m.', 'AM').replace('p.m.', 'PM');
                      return [date, time];
                  }

                  if (config.forecast.type !== 'hourly') {
                      var weekday = dateObj.toLocaleString(language, { weekday: 'short', timeZone: timeZone }).toUpperCase();
                      return weekday;
                  }

                  time = time.replace('a.m.', 'AM').replace('p.m.', 'PM');
                  return time;
              },
          },
        },
        TempAxis: {
          position: 'left',
          beginAtZero: false,
          // Math.min()/Math.max() of an empty list is +/-Infinity; leave the bounds unset then.
          suggestedMin: allTemps.length ? Math.min(...allTemps) - 5 : undefined,
          suggestedMax: allTemps.length ? Math.max(...allTemps) + 3 : undefined,
          grid: {
            display: false,
            drawTicks: false,
          },
          ticks: {
            display: false,
          },
        },
        PrecipAxis: {
          position: 'right',
          suggestedMax: precipMax,
          grid: {
            display: false,
            drawTicks: false,
          },
          ticks: {
            display: false,
          },
        },
      },
      plugins: {
        legend: {
          display: false,
        },
        datalabels: {
          display: (context) => context.dataset.data[context.dataIndex] !== null && context.dataset.data[context.dataIndex] !== undefined,
          backgroundColor: backgroundColor,
          borderColor: context => context.dataset.backgroundColor,
          borderRadius: 0,
          borderWidth: 1.5,
          padding: config.forecast.precipitation_type === 'rainfall' && config.forecast.show_probability && config.forecast.type !== 'hourly' ? 3 : 4,
          color: config.forecast.chart_text_color || textColor,
          font: {
            size: config.forecast.labels_font_size,
            lineHeight: 0.7,
          },
          formatter: function (value, context) {
            return context.dataset.data[context.dataIndex] + '°';
          },
        },
        tooltip: {
          caretSize: 0,
          caretPadding: 15,
          callbacks: {
            title: function (TooltipItem) {
              var datetime = TooltipItem[0].label;
              return new Date(datetime).toLocaleDateString(language, {
                month: 'short',
                day: 'numeric',
                weekday: 'short',
                hour: 'numeric',
                minute: 'numeric',
                hour12: hour12,
                timeZone: timeZone,
              });
            },
            label: function (context) {
              var label = context.dataset.label;
              var value = context.formattedValue;
              var probability = data.forecast[context.dataIndex].precipitation_probability;
              var unit = context.datasetIndex === 2 ? precipUnit : tempUnit;
        
              if (config.forecast.precipitation_type === 'rainfall' && context.datasetIndex === 2 && config.forecast.show_probability && probability !== undefined && probability !== null) {
                return label + ': ' + value + precipUnit + ' / ' + Math.round(probability) + probabilityUnit;
              }
              if (config.forecast.precipitation_type === 'probability' && context.datasetIndex === 2 && probability !== undefined && probability !== null) {
                return label + ': ' + value + probabilityUnit;
              } 
              return label + ': ' + value + unit;
            },
          },
        },
      },
    },
  });
}

computeForecastData({ config, forecastItems } = this) {
  // filter-then-slice via _displayForecasts() so forecast[] stays index-aligned with the chart data.
  var forecast = this._displayForecasts();
  var roundTemp = config.forecast.round_temp == true;
  var dateTime = [];
  var tempHigh = [];
  var tempLow = [];
  var precip = [];

  for (var i = 0; i < forecast.length; i++) {
    var d = forecast[i];
    if (config.forecast.type === 'twice_daily' ) {
      dateTime.push(d.datetime);
      // round_temp now applies to twice_daily too; removed dead `this.mode` check (never set).
      const temp = roundTemp && typeof d.temperature === 'number' ? Math.round(d.temperature) : d.temperature;
      if (d.is_daytime) {
        tempHigh.push(temp);
        tempLow.push(null);
      } else {
        tempHigh.push(null);
        tempLow.push(temp);
      }
    } else {
      dateTime.push(d.datetime);
      tempHigh.push(d.temperature);
      // always push so tempLow stays index-aligned with the labels (null = no value)
      tempLow.push(typeof d.templow === 'number' ? d.templow : null);

      if (roundTemp) {
        if (typeof tempHigh[i] === 'number') {
          tempHigh[i] = Math.round(tempHigh[i]);
        }
        if (typeof tempLow[i] === 'number') {
          tempLow[i] = Math.round(tempLow[i]);
        }
      }
    }
    if (config.forecast.precipitation_type === 'probability') {
      if (typeof d.precipitation_probability == 'number') {
        precip.push(d.precipitation_probability);
      } else {
        precip.push(0);
      }
    } else {
      if (typeof d.precipitation == 'number') {
        precip.push(d.precipitation);
      } else {
        precip.push(0);
      }
    }
  }

  return {
    forecast,
    dateTime,
    tempHigh,
    tempLow,
    precip,
  }
}

updateChart({ forecasts, forecastChart } = this) {
  if (!forecasts || !forecasts.length) {
    return [];
  }

  const data = this.computeForecastData();

  if (forecastChart) {
    forecastChart.data.labels = data.dateTime;
    forecastChart.data.datasets[0].data = data.tempHigh;
    forecastChart.data.datasets[1].data = data.tempLow;
    forecastChart.data.datasets[2].data = data.precip;
    forecastChart.update();
  }
}

  render({config, _hass, weather} = this) {
    if (!config || !_hass) {
      return html``;
    }
    if (!weather || !weather.attributes) {
      return html`
        <style>
          .card {
            padding-top: ${config.title? '0px' : '16px'};
            padding-right: 16px;
            padding-bottom: 16px;
            padding-left: 16px;
          }
        </style>
        <ha-card header="${config.title}">
          <div class="card">
            Please, check your weather entity
          </div>
        </ha-card>
      `;
    }
    return html`
      <style>
        ha-icon {
          color: var(--paper-item-icon-color);
        }
        img {
          width: ${config.icons_size}px;
          height: ${config.icons_size}px;
        }
        .card {
          padding-top: ${config.title ? '0px' : '16px'};
          padding-right: 16px;
          padding-bottom: ${config.show_last_changed === true ? '2px' : '16px'};
          padding-left: 16px;
        }
        .main {
          display: flex;
          align-items: center;
          font-size: ${config.current_temp_size}px;
          margin-bottom: 10px;
        }
        .main ha-icon {
          --mdc-icon-size: 50px;
          margin-right: 14px;
        }
        .main img {
          width: ${config.icons_size * 2}px;
          height: ${config.icons_size * 2}px;
          margin-right: 14px;
        }
        .main div {
          line-height: 0.9;
        }
        .main span {
          font-size: 18px;
          color: var(--secondary-text-color);
        }
        .main .temp {
           cursor: pointer;
        }
        .main .feels-like {
          font-size: 13px;
          margin-top: 5px;
          font-weight: 400;
          cursor: pointer;          
        }
        .main .description {
          font-style: italic;
          font-size: 13px;
          margin-left: 20px;
          font-weight: 400;
        }
        .attributes {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 6px;
          font-weight: 300;
        }
        .attributes .humidity {
           cursor: pointer;
        }
        .attributes .option1 {
           cursor: pointer;
        }
        .attributes .option2 {
           cursor: pointer;
        }
        .attributes .option3 {
           cursor: pointer;
        }
        .attributes .press {
           cursor: pointer;
        }
        .attributes .dew_point {
           cursor: pointer;
        }
        .attributes .visibility {
           cursor: pointer;
        }
        .attributes .uv {
           cursor: pointer;
        }
        .attributes .winddir {
           cursor: pointer;
        }
        .attributes .windspeed {
           cursor: pointer;
        }
        .attributes .wind_gust_speed {
           cursor: pointer;
        }
        .chart-container {
          position: relative;
          height: ${config.forecast.chart_height}px;
          /* removed invalid // comment */
        }
        .forecast-container {
          max-width: 100%;
        }
        .conditions {
          position: relative;
          display: flex;
          justify-content: space-around;
          align-items: center;
          padding: 0px 10px 0px 10px;
          cursor: pointer;
        }
        .forecast-item {
          display: flex;
          min-width: 0;
          flex-direction: column;
          align-items: center;
          text-align: center;
        }
        .forecast-description {
          position: fixed;
          z-index: 10;
          max-height: 40vh;
          box-sizing: border-box;
          overflow-y: auto;
          pointer-events: none;
          padding: 8px;
          border-radius: 6px;
          background: var(--card-background-color, var(--ha-card-background, white));
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
          color: var(--secondary-text-color);
          font-size: ${config.forecast.labels_font_size}px;
          line-height: 1.25;
          text-align: center;
          white-space: normal;
          overflow-wrap: anywhere;
        }
        .forecast-item:focus-visible {
          outline: 1px solid var(--primary-color);
          outline-offset: 2px;
        }
        .wind-details {
          display: flex;
          justify-content: space-around;
          align-items: center;
          font-weight: 300;
          padding: 0px 10px 0px 10px;
          cursor: pointer;
        }
        .wind-detail {
          display: flex;
          align-items: center;
          margin: 1px;
          flex-wrap: wrap;
        }
        .wind-detail ha-icon {
          --mdc-icon-size: 15px;
          margin-right: 1px;
        }
        .wind-icon {
          margin-right: 1px;
          position: relative;
          bottom: 1px;
        }
        .wind-speed {
          font-size: ${config.forecast.labels_font_size}px;
          margin-right: 1px;
        }
        .wind-unit {
          font-size: 9px;
          margin-left: 1px;
        }
        .current-time {
          position: absolute;
          top: 20px;
          right: 16px;
          font-size: ${config.time_size}px;
        }
        .date-text {
          font-size: ${config.day_date_size}px;
          color: var(--secondary-text-color);
        }
        .updated {
          font-size: 13px;
          /* align-items: right is not a valid value; use text-align */
          text-align: right;
          font-weight: 300;
          margin-bottom: 1px;
        }
      </style>

      <ha-card header="${config.title}">
        <div class="card">
          ${this.renderMain()}
          ${this.renderAttributes()}
          <div class="forecast-container">
            <div class="chart-container">
              <canvas id="forecastChart"></canvas>
            </div>
            ${this.renderForecastConditionIcons()}
            ${this.renderWind()}
          </div>
            ${this.activeForecastDescription ? html`
              <div class="forecast-description" style="${this.forecastTooltipStyle}">
                ${this.activeForecastDescription}
              </div>
            ` : ''}
          ${this.renderLastUpdated()}
        </div>
      </ha-card>
    `;
  }

renderMain({ config, sun, weather, temperature, feels_like, description } = this) {
  if (config.show_main === false)
    return html``;

  const use12HourFormat = this._use12h();
  const showTime = config.show_time;
  const showDay = config.show_day;
  const showDate = config.show_date;
  const showFeelsLike = config.show_feels_like;
  const showDescription = config.show_description;
  const showCurrentCondition = config.show_current_condition !== false;
  const showTemperature = config.show_temperature !== false;
  const showSeconds = config.show_time_seconds === true;

  let roundedTemperature = parseFloat(temperature);
  if (!isNaN(roundedTemperature) && roundedTemperature % 1 !== 0) {
    roundedTemperature = Math.round(roundedTemperature * 10) / 10;
  }

  // feels-like of 0 was hidden by a truthiness check; the template now tests !isNaN().
  let roundedFeelsLike = parseFloat(feels_like);
  if (!isNaN(roundedFeelsLike) && roundedFeelsLike % 1 !== 0) {
    roundedFeelsLike = Math.round(roundedFeelsLike * 10) / 10;
  }

  // sun.sun may be missing (this.sun is null); treat that as daytime instead of throwing.
  const sunState = sun ? sun.state : undefined;
  const iconHtml = config.animated_icons || config.icons
    ? html`<img src="${this.getWeatherIcon(weather.state, sunState)}" alt="">`
    : html`<ha-icon icon="${this.getWeatherIcon(weather.state, sunState)}"></ha-icon>`;

  const updateClock = () => {
    const currentDate = new Date();
    const timeOptions = {
      hour12: use12HourFormat,
      hour: 'numeric',
      minute: 'numeric',
      second: showSeconds ? 'numeric' : undefined,
      timeZone: this._timeZone()
    };
    const currentTime = currentDate.toLocaleTimeString(this.language, timeOptions);
    const currentDayOfWeek = currentDate.toLocaleString(this.language, { weekday: 'long', timeZone: this._timeZone() }).toUpperCase();
    const currentDateFormatted = currentDate.toLocaleDateString(this.language, { month: 'long', day: 'numeric', timeZone: this._timeZone() });

    const mainDiv = this.shadowRoot.querySelector('.main');
    if (mainDiv) {
      const clockElement = mainDiv.querySelector('#digital-clock');
      if (clockElement) {
        clockElement.textContent = currentTime;
      }
      if (showDay) {
        const dayElement = mainDiv.querySelector('.date-text.day');
        if (dayElement) {
          dayElement.textContent = currentDayOfWeek;
        }
      }
      if (showDate) {
        const dateElement = mainDiv.querySelector('.date-text.date');
        if (dateElement) {
          dateElement.textContent = currentDateFormatted;
        }
      }
    }
  };

  updateClock();

  // was `setInterval(updateClock, 1000)` on every render, which leaked a new timer
  // per hass update. Keep one timer that always runs the latest updateClock.
  this._clockFn = updateClock;
  if (showTime) {
    this._startClock();
  } else {
    this._stopClock();
  }

  return html`
    <div class="main">
      ${iconHtml}
      <div>
        <div>
          <div  class="temp" @click="${(e) => this.showMoreInfo(config.temp)}">
            ${showTemperature ? html`${roundedTemperature}<span>${this.getUnit('temperature')}</span>` : ''}
          </div>  
          ${showFeelsLike && !isNaN(roundedFeelsLike) ? html`
            <div class="feels-like" @click="${(e) => this.showMoreInfo(config.feels_like)}">
              ${this.ll('feelsLike')}
              ${roundedFeelsLike}${this.getUnit('temperature')}
            </div>
          ` : ''}
          ${showCurrentCondition ? html`
            <div class="current-condition">
              <span>${this.ll(weather.state)}</span>
            </div>
          ` : ''}
        </div>
        </div>
        ${showDescription ? html`
          <div class="description">
            ${description}
          </div>
        ` : ''}
        ${showTime ? html`
          <div class="current-time">
            <div id="digital-clock"></div>
            ${showDay ? html`<div class="date-text day"></div>` : ''}
            ${showDay && showDate ? html` ` : ''}
            ${showDate ? html`<div class="date-text date"></div>` : ''}
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

renderAttributes({ config, humidity, pressure, windSpeed, windDirection, sun, language, uv_index, dew_point, wind_gust_speed, visibility, option1, option2, option3 } = this) {
  // conversion goes through convertSpeed()/convertPressure() (unit tables) instead of the
  // nested if/else chain. Gust speed is now converted too (it used to be shown in the source
  // unit but labelled with the target unit).
  const weatherAttrs = this.weather.attributes;
  const dWindSpeed = this.convertSpeed(windSpeed, weatherAttrs.wind_speed_unit, this.unitSpeed);
  const dGustSpeed = this.convertSpeed(wind_gust_speed, weatherAttrs.wind_speed_unit, this.unitSpeed);
  const dPressure = this.convertPressure(pressure, weatherAttrs.pressure_unit, this.unitPressure);
  const dhumidity = Number(humidity).toFixed(0);
  const dDewpoint = Number(dew_point).toFixed(1);

  if (config.show_attributes == false)
    return html``;

  const showHumidity = config.show_humidity !== false;
  const showPressure = config.show_pressure !== false;
  const showWindDirection = config.show_wind_direction !== false;
  const showWindSpeed = config.show_wind_speed !== false;
  const showSun = config.show_sun !== false;
  const showDewpoint = config.show_dew_point == true;
  const showWindgustspeed = config.show_wind_gust_speed == true;
  const showVisibility = config.show_visibility == true;
  const show_uv_index = config.show_uv_index == true;

  // the option1/2/3 divs are now only rendered when the entity exists, their column is
  // shown when the option is set (before, option1 needed humidity/pressure/dew point/visibility),
  // and the malformed closing tags `</div)` are fixed.
  return html`
    <div class="attributes">
      ${((showHumidity && humidity !== undefined) || (showPressure && dPressure !== undefined) || (showDewpoint && dew_point !== undefined) || (showVisibility && visibility !== undefined) || option1) ? html`
        <div>
          ${showHumidity && humidity !== undefined ? html`
          <div class="humidity" @click="${(e) => this.showMoreInfo(config.humid)}">
            <ha-icon icon="hass:water-percent"></ha-icon> ${dhumidity} %<br>
          </div>
          ` : ''}
          ${showPressure && dPressure !== undefined ? html`
          <div class="press" @click="${(e) => this.showMoreInfo(config.press)}">
            <ha-icon icon="hass:gauge"></ha-icon> ${dPressure} ${this.unitLabel(this.unitPressure)} <br>
          </div>
          ` : ''}
          ${showDewpoint && dew_point !== undefined ? html`
          <div class="dew_point" @click="${(e) => this.showMoreInfo(config.dew_point)}">
            <ha-icon icon="hass:thermometer-water"></ha-icon> ${dDewpoint} ${this.weather.attributes.temperature_unit} <br>
          </div>
          ` : ''}
          ${showVisibility && visibility !== undefined ? html`
          <div class="visibility" @click="${(e) => this.showMoreInfo(config.visibility)}">
            <ha-icon icon="hass:eye"></ha-icon> ${visibility} ${this.weather.attributes.visibility_unit} <br>
          </div>
          ` : ''}
          ${option1 ? html`
          <div class="option1" @click="${(e) => this.showMoreInfo(config.option1)}">
            ${option1.attributes.friendly_name} ${this._hass.formatEntityState(option1)}
          </div>
          ` : ''}
        </div>
      ` : ''}
      ${((showSun && sun) || (show_uv_index && uv_index !== undefined) || option2) ? html`
        <div>
          ${show_uv_index && uv_index !== undefined ? html`
            <div class="uv" @click="${(e) => this.showMoreInfo(config.uv)}">
              <ha-icon icon="hass:white-balance-sunny"></ha-icon> UV: ${Math.round(uv_index * 10) / 10}
            </div>
          ` : ''}
          ${showSun && sun ? html`
            <div>
              ${this.renderSun({ sun, language })}
            </div>
          ` : ''}
          ${option2 ? html`
          <div class="option2" @click="${(e) => this.showMoreInfo(config.option2)}">
            ${option2.attributes.friendly_name} ${this._hass.formatEntityState(option2)}
          </div>
          ` : ''}
        </div>
      ` : ''}
      ${((showWindDirection && windDirection !== undefined) || (showWindSpeed && dWindSpeed !== undefined) || (showWindgustspeed && dGustSpeed !== undefined) || option3) ? html`
        <div>
          ${showWindDirection && windDirection !== undefined ? html`
           <div class="winddir" @click="${(e) => this.showMoreInfo(config.winddir)}">
            <ha-icon icon="hass:${this.getWindDirIcon(windDirection)}"></ha-icon> ${this.getWindDir(windDirection)} <br>
          </div>
          ` : ''}
          ${showWindSpeed && dWindSpeed !== undefined ? html`
           <div class="windspeed" @click="${(e) => this.showMoreInfo(config.windspeed)}">
            <ha-icon icon="hass:weather-windy"></ha-icon>
            ${dWindSpeed} ${this.unitLabel(this.unitSpeed)} <br>
           </div>
          ` : ''}
          ${showWindgustspeed && dGustSpeed !== undefined ? html`
           <div class="wind_gust_speed" @click="${(e) => this.showMoreInfo(config.wind_gust_speed)}">
            <ha-icon icon="hass:weather-windy-variant"></ha-icon>
            ${dGustSpeed} ${this.unitLabel(this.unitSpeed)} <br>
           </div>
          ` : ''}
          ${option3 ? html`
          <div class="option3" @click="${(e) => this.showMoreInfo(config.option3)}">
            ${option3.attributes.friendly_name} ${this._hass.formatEntityState(option3)}
          </div>
          ` : ''}
        </div>
      ` : ''}
    </div>
`;
}

renderSun({ sun, language, config } = this) {
  if (sun == undefined) {
    return html``;
  }

  const use12HourFormat = this._use12h();
  const timeOptions = {
    hour12: use12HourFormat,
    hour: 'numeric',
    minute: 'numeric',
    timeZone: this._timeZone()
  };

  return html`
    <ha-icon icon="mdi:weather-sunset-up"></ha-icon>
      ${new Date(sun.attributes.next_rising).toLocaleTimeString(language, timeOptions)}<br>
    <ha-icon icon="mdi:weather-sunset-down"></ha-icon>
      ${new Date(sun.attributes.next_setting).toLocaleTimeString(language, timeOptions)}
  `;
}

renderForecastConditionIcons({ config, forecastItems, sun } = this) {
  // shared, autoscroll-aware list so the icons line up with the chart columns.
  const forecast = this._displayForecasts();

  if (config.forecast.condition_icons === false) {
    return html``;
  }

  return html`
    <div class="conditions" @click="${(e) => this.showMoreInfo(config.entity)}">
      ${forecast.map((item, index) => {
        const forecastTime = new Date(item.datetime);
        // without a sun.sun entity there is no sunrise/sunset; treat every period as daytime.
        const sunriseTime = new Date(sun ? sun.attributes.next_rising : 0);
        const sunsetTime = new Date(sun ? sun.attributes.next_setting : 0);

        // Adjust sunrise and sunset times to match the date of forecastTime
        const adjustedSunriseTime = new Date(forecastTime);
        adjustedSunriseTime.setHours(sunriseTime.getHours());
        adjustedSunriseTime.setMinutes(sunriseTime.getMinutes());
        adjustedSunriseTime.setSeconds(sunriseTime.getSeconds());

        const adjustedSunsetTime = new Date(forecastTime);
        adjustedSunsetTime.setHours(sunsetTime.getHours());
        adjustedSunsetTime.setMinutes(sunsetTime.getMinutes());
        adjustedSunsetTime.setSeconds(sunsetTime.getSeconds());

        let isDayTime;

        if (typeof item.is_daytime === 'boolean') {
          // twice_daily forecasts report day/night directly
          isDayTime = item.is_daytime;
        } else if (!sun || config.forecast.type === 'daily') {
          // For daily forecast, assume it's day time
          isDayTime = true;
        } else {
          // For other forecast types, determine based on sunrise and sunset times
          isDayTime = forecastTime >= adjustedSunriseTime && forecastTime <= adjustedSunsetTime;
        }

        const weatherIcons = isDayTime ? weatherIconsDay : weatherIconsNight;
        const condition = item.condition;

        let iconHtml;

        if (config.animated_icons || config.icons) {
          const iconSrc = config.animated_icons ?
            `${this.baseIconPath}${weatherIcons[condition]}.svg` :
            `${this.config.icons}${weatherIcons[condition]}.svg`;
          iconHtml = html`<img class="icon" src="${iconSrc}" alt="${this.ll(condition)}">`;
        } else {
          iconHtml = html`<ha-icon title="${this.ll(condition)}" icon="${this.getWeatherIcon(condition, sun ? sun.state : undefined)}"></ha-icon>`;
        }

        let description = '';
        if (this._showForecastDescriptions()) {
          const extra = this._getExtraForecast(item, index);
          description = this._forecastDescriptionType() === 'short'
            ? extra?.short_description
            : extra?.detailed_description || extra?.short_description;
        }

        return html`
          <div
            class="forecast-item"
            tabindex="${description ? '0' : '-1'}"
            @pointerenter="${(event) => this._showForecastTooltip(event, description)}"
            @pointerleave="${(event) => this._hideForecastTooltip(event)}"
            @click="${(event) => this._toggleForecastTooltip(event, description)}"
          >
            ${iconHtml}
          </div>
        `;
      })}
    </div>
  `;
}

renderWind({ config, weather, windSpeed, windDirection, forecastItems } = this) {
  const showWindForecast = config.forecast.show_wind_forecast !== false;

  if (!showWindForecast) {
    return html``;
  }

  // shared, autoscroll-aware list (see _displayForecasts) and the shared convertSpeed() helper.
  // A forecast item without wind_speed now renders blank instead of NaN.
  const forecast = this._displayForecasts();
  const sourceUnit = this.weather.attributes.wind_speed_unit;

  return html`
    <div class="wind-details" @click="${(e) => this.showMoreInfo(config.entity)}">
      ${forecast.map((item) => {
        const dWindSpeed = this.convertSpeed(item.wind_speed, sourceUnit, this.unitSpeed);

        return html`
          <div class="wind-detail">
            <ha-icon class="wind-icon" icon="hass:${this.getWindDirIcon(item.wind_bearing)}"></ha-icon>
            <span class="wind-speed">${dWindSpeed}</span>
          </div>
        `;
      })}
    </div>
  `;
}

renderLastUpdated() {
  if (!this.config.show_last_changed) {
    return html``;
  }
  const lastUpdatedString = this.weather.last_updated;
  const lastUpdatedTimestamp = new Date(lastUpdatedString).getTime();
  const currentTimestamp = Date.now();
  const timeDifference = currentTimestamp - lastUpdatedTimestamp;

  const minutesAgo = Math.floor(timeDifference / (1000 * 60));
  const hoursAgo = Math.floor(minutesAgo / 60);

  const locale = this.language;

  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });

  let formattedLastUpdated;

  if (hoursAgo > 0) {
    formattedLastUpdated = formatter.format(-hoursAgo, 'hour');
  } else {
    formattedLastUpdated = formatter.format(-minutesAgo, 'minute');
  }

  return html`
    <div class="updated">
      <div>
        ${formattedLastUpdated}
      </div>
    </div>
  `;
}

  _fire(type, detail, options) {
    const node = this.shadowRoot;
    options = options || {};
    detail = (detail === null || detail === undefined) ? {} : detail;
    const event = new Event(type, {
      bubbles: options.bubbles === undefined ? true : options.bubbles,
      cancelable: Boolean(options.cancelable),
      composed: options.composed === undefined ? true : options.composed
    });
    event.detail = detail;
    node.dispatchEvent(event);
    return event;
  }

  showMoreInfo(entity) {
    // fall back to the weather entity when the clicked item has no dedicated sensor
    // configured (it used to fire more-info with entityId undefined, which did nothing).
    this._fire('hass-more-info', { entityId: entity || this.config.entity });
  }
}

customElements.define('htrn-weather-chart-card', HTRNWeatherChartCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "htrn-weather-chart-card",
  name: "HTRN Weather Chart Card",
  description: "A custom weather card with chart.",
  preview: true,
  documentationURL: "https://github.com/fancygaphtrn/htrn-weather-chart-card"
});

// log the card name and version when the script is loaded (helps with support requests)
console.info(
  `%c HTRN-WEATHER-CHART-CARD %c v${version} `,
  'color: white; background: #44739e; font-weight: 700;',
  'color: #44739e; background: white; font-weight: 700;'
);