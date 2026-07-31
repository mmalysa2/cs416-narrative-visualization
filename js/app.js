// Parameter: stores the current state of the visualization.
const state = {
  scene: 1,
  triggerActive: false
};

const svg = d3
  .select("#chart")
  .attr("viewBox", "0 0 800 420")
  .attr("preserveAspectRatio", "xMidYMid meet");

/**
 * Constructs the current visualization from the state parameters.
 */
function render() {
  // Clear the prior scene before reconstructing it.
  svg.selectAll("*").remove();

  const circleX = state.triggerActive ? 600 : 200;
  const circleColor = state.triggerActive ? "#d1495b" : "#1f77b4";

  svg
    .append("circle")
    .attr("cx", circleX)
    .attr("cy", 210)
    .attr("r", 70)
    .attr("fill", circleColor);

  svg
    .append("text")
    .attr("x", circleX)
    .attr("y", 215)
    .attr("text-anchor", "middle")
    .attr("fill", "white")
    .attr("font-size", 22)
    .attr("font-weight", 700)
    .text(`Scene ${state.scene}`);

  d3
    .select("#scene-title")
    .text(
      state.triggerActive
        ? "Updated state"
        : "Initial state"
    );

  d3
    .select("#scene-description")
    .text(
      state.triggerActive
        ? "The trigger changed the parameters and reconstructed the scene."
        : "Click the button to change the visualization state."
    );

  d3
    .select("#state-display")
    .text(
      `scene = ${state.scene}, triggerActive = ${state.triggerActive}`
    );
}

// Trigger: connects a user action to a parameter change.
d3
  .select("#test-trigger")
  .on("click", function () {
    state.triggerActive = !state.triggerActive;
    state.scene = state.triggerActive ? 2 : 1;

    render();
  });

// Construct the initial scene.
render();