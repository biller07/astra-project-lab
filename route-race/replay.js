// Route Race · MIT · See LICENSE
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./engine.js'), require('./experiment.js'));
  } else {
    root.RouteReplay = factory(root.RouteEngine, root.RouteExperiment);
  }
})(globalThis, function (engine, experimentCode) {
  'use strict';

  function search(grid) {
    return {
      bfs: engine.solve(grid, 'bfs'),
      dijkstra: engine.solve(grid, 'dijkstra'),
      astar: engine.solve(grid, 'astar')
    };
  }

  function generate(experiment) {
    // Keep all terrain in both codes. Flatten costs only on the uniform search copy.
    const codes = {
      uniform: experimentCode.encode({ ...experiment, weighted: false }),
      weighted: experimentCode.encode({ ...experiment, weighted: true })
    };
    const { grid } = experiment;
    const uniform = { ...grid, cells: grid.cells.map(cell => cell === 5 ? 1 : cell) };
    return {
      schema: 'route-race/replay-v1',
      units: { cost: 'points', visited: 'nodes', steps: 'steps', round: 'rounds' },
      codes,
      runs: { uniform: search(uniform), weighted: search(grid) }
    };
  }

  function stringify(experiment) {
    return JSON.stringify(generate(experiment)) + '\n';
  }

  return { generate, stringify };
});
