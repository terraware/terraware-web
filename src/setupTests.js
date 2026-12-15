// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

// Start the mock API server and fail any test that makes an unmocked request.
import './test-utils/msw/setup';
// Load the string tables before anything renders, so components see real copy rather than
// undefined. See src/test-utils/README.md.
import './test-utils/setupStrings';

// Without a canvas backend, jsdom logs an error before returning null. TextTruncated and Chart
// already handle a missing 2D context. Tests that need drawing can supply their own context.
const getContext = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (type, ...args) {
  return type === '2d' ? null : getContext.call(this, type, ...args);
};

// jsdom has no layout to scroll.
window.scrollTo = () => {};

// jsdom implements no IntersectionObserver. This stub is inert, so a test that needs intersections
// to fire has to install its own.
global.IntersectionObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
};

// jsdom implements no object URLs, and components that preview chosen files call them while
// rendering. Each URL is distinct, like a real one, because previews use the URL as a React key.
let objectUrlCount = 0;
URL.createObjectURL = () => `blob:stub-${++objectUrlCount}`;
URL.revokeObjectURL = () => undefined;
