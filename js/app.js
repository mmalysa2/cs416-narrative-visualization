// --------------------------------------------------
// 1. Formatting and parsing helpers
// --------------------------------------------------

const parseDate = d3.timeParse("%m/%d/%Y");

const formatDate = d3.timeFormat("%b. %d, %Y");
const formatMonthYear = d3.timeFormat("%b. %Y");

const formatCurrency = d3.format("$,.2f");
const formatAxisCurrency = d3.format("$,.0f");
const formatPercent = d3.format("+.1f");


/**
 * Convert a Capital IQ currency string such as "$115.53"
 * into the JavaScript number 115.53.
 */
function parseCurrency(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  return Number(value.replace(/[$,]/g, ""));
}


// --------------------------------------------------
// 2. Narrative visualization parameters
// --------------------------------------------------

const state = {
  scene: "overview",
  selectedDate: null,
  showTargetRange: false,
  data: []
};


// --------------------------------------------------
// 3. Scene configuration
// --------------------------------------------------

const sceneConfig = {
  overview: {
    label: "Full-period overview",

    title:
      "Bear Stearns (NYSE:BSC): January 2006–May 2008",

    description:
      "The overview compares Bear Stearns' share price with the " +
      "median Wall Street analyst price target across the full period",

    detailTitle: "The full collapse",

    detailText:
      "Select one of the four chapters to drill into a " +
      "specific stage of the story.",

    startDate: new Date(2006, 0, 1),
    endDate: new Date(2008, 4, 30)
  },

  "warning-signs": {
    label: "Chapter 1 of 4",

    title: "The Build-Up",

    detailTitle: "The stock continues to rally",

    detailText:
      "Bear Stearns posted record earnings in Dec-2006 on " +
      "the back of strong M&A and credit-derivative deals; " +
      "but in May-2007, Goldman Sachs was the first to slash its earnings target " +
      "of Bear Stearns, citing heavy exposure to the mortgage securitization business.", 

    startDate: new Date(2006, 0, 1),
    endDate: new Date(2007, 5, 31)
  },

  "late-deterioration": {
    label: "Chapter 2 of 4",

    title: "Late-2007 Deterioration",

    detailTitle: "Company news is not positive",

    detailText:
      "In Dec-2007, Bear Stearns reports its first-ever quarterly loss, " +
      "driven by ~$2B of bad debt write-downs. Prosecutors launch a " +
      "criminal probe into two Bear Stearns hedge funds which were reported " + 
      " to have lost all of their value.",

    startDate: new Date(2007, 6, 1),
    endDate: new Date(2008, 2, 9)
  },

  collapse: {
    label: "Chapter 3 of 4",

    title: "The Collapse",

    detailTitle: "The ride is over",

    detailText:
      "This tightly-focused 1-week view shows just how quickly the firm " +
      "collapsed. As famously documented in 'The Big Short', in a single  " +
      "hour-long investor panel on March 14, 2008, the stock dropped 38%. " +
      "On that day alone, $3.7B of equity market value was incinerated. ",

    startDate: new Date(2008, 2, 10),
    endDate: new Date(2008, 2, 16)
  },

  "jpm-acquisition": {
    label: "Chapter 4 of 4",

    title: "Acquisition by JPMorgan",

    detailTitle: "Bear Stearns is acquired by JPMorgan for $10/share",

    detailText:
      "In an emergency fire sale, JPMorgan agrees to acquire Bear Stearns " +
      "for $2/share on March 16, 2008 under pressure from the Federal Reserve. " +
      "This acquisition price finalized at $10/share on March 24, 2008.",

    startDate: new Date(2008, 2, 17),
    endDate: new Date(2008, 4, 30)
  }
};


// --------------------------------------------------
// 4. SVG dimensions
// --------------------------------------------------

const chartWidth = 1000;
const chartHeight = 560;

const margin = {
  top: 38,
  right: 28,
  bottom: 66,
  left: 76
};

const innerWidth =
  chartWidth - margin.left - margin.right;

const innerHeight =
  chartHeight - margin.top - margin.bottom;


// --------------------------------------------------
// 5. Select and configure the SVG
// --------------------------------------------------

const svg = d3
  .select("#chart")
  .attr(
    "viewBox",
    `0 0 ${chartWidth} ${chartHeight}`
  )
  .attr("preserveAspectRatio", "xMidYMid meet");


// --------------------------------------------------
// 6. Parse each CSV row
// --------------------------------------------------

function parseMarketRow(row) {
  return {
    date: parseDate(row.Date),

    stockPrice: parseCurrency(row["Stock Price"]),

    targetLow: parseCurrency(
      row["Price Target Low"]
    ),

    targetMedian: parseCurrency(
      row["Price Target Median"]
    ),

    targetHigh: parseCurrency(
      row["Price Target High"]
    ),

    analystCount: Number(row["Total #"])
  };
}


// --------------------------------------------------
// 7. Load the Capital IQ dataset
// --------------------------------------------------

d3.csv(
  "./data/bear-stearns-stock-data.csv",
  parseMarketRow
)
  .then(function (data) {
    state.data = data
        .filter(function (d) {
        return (
            d.date !== null &&
            d.stockPrice !== null &&
            d.targetMedian !== null
        );
    })
    .sort(function (a, b) {
        return a.date - b.date;
    });

    console.log(
      `Loaded ${state.data.length} Bear Stearns observations.`
    );

    console.log("First observation:", state.data[0]);

    console.log(
      "Last observation:",
      state.data[state.data.length - 1]
    );

    wireSceneTriggers();
    renderScene();
    
  })
  .catch(function (error) {
    console.error(
      "Unable to load the Bear Stearns CSV:",
      error
    );

    showDataError();
  });


// --------------------------------------------------
// 8. Render the current narrative scene
// --------------------------------------------------

function renderScene() {
  const config = sceneConfig[state.scene];

  const visibleData = state.data.filter(function (d) {
    return (
      d.date >= config.startDate &&
      d.date <= config.endDate
    );
  });

  if (visibleData.length === 0) {
    showDataError();
    return;
  }

  updateSceneText(config);
  updateSceneControls();
  updatePanelMetrics(visibleData);

  // Clear the previous chart scene.
  svg.selectAll("*").remove();

  const maximumValue = d3.max(
    visibleData,
    function (d) {
      return Math.max(
        d.stockPrice ?? 0,
        d.targetHigh ?? 0,
        d.targetMedian ?? 0
      );
    }
  );

  const yMaximum =
    Math.ceil(maximumValue / 25) * 25;

  const xScale = d3
    .scaleTime()
    .domain([
      config.startDate,
      config.endDate
    ])
    .range([0, innerWidth]);

  const yScale = d3
    .scaleLinear()
    .domain([0, yMaximum])
    .range([innerHeight, 0]);

  const chart = svg
    .append("g")
    .attr(
      "transform",
      `translate(${margin.left},${margin.top})`
    );

  drawGridlines(chart, yScale);

  drawAxes(
    chart,
    xScale,
    yScale
  );

  drawAxisLabels(chart);

  drawPriceLine(
    chart,
    visibleData,
    xScale,
    yScale
  );

  drawMedianTargetLine(
    chart,
    visibleData,
    xScale,
    yScale
  );

  drawLegend(chart);

  drawTooltip(
    chart,
    visibleData,
    xScale,
    yScale
  );

  /*
   * A brief fade helps communicate that a new scene
   * has been constructed.
   */
  svg
    .style("opacity", 0)
    .transition()
    .duration(250)
    .style("opacity", 1);
}

// --------------------------------------------------
// 9. Update scene narrative copy
// --------------------------------------------------

function updateSceneText(config) {
  d3.select("#scene-label")
    .text(config.label);

  d3.select("#scene-title")
    .text(config.title);

  d3.select("#detail-title")
    .text(config.detailTitle);

  d3.select("#detail-text")
    .text(config.detailText);
}

// --------------------------------------------------
// 10. Update active controls
// --------------------------------------------------

function updateSceneControls() {
  const isOverview =
    state.scene === "overview";

  d3.select("#overview-button")
    .property("hidden", isOverview);

  d3.selectAll(".chapter-card")
    .classed(
      "is-active",
      function () {
        return (
          this.dataset.scene === state.scene
        );
      }
    )
    .attr(
      "aria-pressed",
      function () {
        return (
          this.dataset.scene === state.scene
        );
      }
    );
}

// --------------------------------------------------
// 9. Gridlines
// --------------------------------------------------

function drawGridlines(chart, yScale) {
  const gridlineAxis = d3
    .axisLeft(yScale)
    .ticks(8)
    .tickSize(-innerWidth)
    .tickFormat("");

  chart
    .append("g")
    .attr("class", "gridlines")
    .call(gridlineAxis);
}


// --------------------------------------------------
// 10. Scene-specific axes
// --------------------------------------------------

function drawAxes(chart, xScale, yScale) {
  let xTickInterval;
  let xTickFormat;

  switch (state.scene) {
    case "warning-signs":
      xTickInterval = d3.timeWeek.every(8);
      xTickFormat = d3.timeFormat("%b %Y");
      break;

    case "late-deterioration":
      xTickInterval = d3.timeMonth.every(1);
      xTickFormat = d3.timeFormat("%b %Y");
      break;

    case "collapse":
      xTickInterval = d3.timeDay.every(1);
      xTickFormat = d3.timeFormat("%b %d");
      break;

    case "jpm-acquisition":
      xTickInterval = d3.timeWeek.every(2);
      xTickFormat = d3.timeFormat("%b %d");
      break;

    default:
      xTickInterval = d3.timeMonth.every(3);
      xTickFormat = d3.timeFormat("%b %Y");
  }

  const xAxis = d3
    .axisBottom(xScale)
    .ticks(xTickInterval)
    .tickFormat(xTickFormat)
    .tickSizeOuter(0);

  const yAxis = d3
    .axisLeft(yScale)
    .ticks(8)
    .tickFormat(formatAxisCurrency)
    .tickSizeOuter(0);

  chart
    .append("g")
    .attr("class", "axis x-axis")
    .attr(
      "transform",
      `translate(0,${innerHeight})`
    )
    .call(xAxis);

  chart
    .append("g")
    .attr("class", "axis y-axis")
    .call(yAxis);
}


// --------------------------------------------------
// 11. Axis labels
// --------------------------------------------------

function drawAxisLabels(chart) {
  chart
    .append("text")
    .attr("class", "axis-title")
    .attr("x", 0)
    .attr("y", -17)
    .attr("text-anchor", "start")
    .text("Price per share");

  chart
    .append("text")
    .attr("class", "axis-title")
    .attr("x", innerWidth)
    .attr("y", innerHeight + 55)
    .attr("text-anchor", "end")
    .text("Date");
}


// --------------------------------------------------
// 12. Bear Stearns share-price line
// --------------------------------------------------

function drawPriceLine(
  chart,
  visibleData,
  xScale,
  yScale
) {
  const priceLine = d3
    .line()
    .defined(function (d) {
      return (
        d.date !== null &&
        d.stockPrice !== null
      );
    })
    .x(function (d) {
      return xScale(d.date);
    })
    .y(function (d) {
      return yScale(d.stockPrice);
    })
    .curve(d3.curveLinear);

  chart
    .append("path")
    .datum(visibleData)
    .attr("class", "data-line price-line")
    .attr("d", priceLine);
}


// --------------------------------------------------
// 13. Median analyst-target line
// --------------------------------------------------

function drawMedianTargetLine(
  chart,
  visibleData,
  xScale,
  yScale
) {
  const targetLine = d3
    .line()
    .defined(function (d) {
      return (
        d.date !== null &&
        d.targetMedian !== null
      );
    })
    .x(function (d) {
      return xScale(d.date);
    })
    .y(function (d) {
      return yScale(d.targetMedian);
    })

    // Price targets remain in effect until changed,
    // so a stepped line is more accurate than a
    // smoothly interpolated line.
    .curve(d3.curveStepAfter);

  chart
    .append("path")
    .datum(visibleData)
    .attr(
      "class",
      "data-line target-median-line"
    )
    .attr("d", targetLine);
}

// --------------------------------------------------
// 14. Interactive chart tooltip
// --------------------------------------------------

function drawTooltip(
  chart,
  visibleData,
  xScale,
  yScale
) {
  /*
   * Locate the observation whose date is closest
   * to the user's horizontal mouse position.
   */
  const bisectDate = d3
    .bisector(function (d) {
      return d.date;
    })
    .center;

  /*
   * Create one HTML tooltip inside the chart container.
   * The data join prevents duplicate tooltips if the
   * chart is reconstructed later.
   */
  const tooltip = d3
    .select(".chart-container")
    .selectAll(".chart-tooltip")
    .data([null])
    .join("div")
    .attr("class", "chart-tooltip")
    .attr("role", "status")
    .attr("aria-live", "polite");

  /*
   * This SVG group contains the vertical guide line
   * and the two highlighted data points.
   */
  const focus = chart
    .append("g")
    .attr("class", "chart-focus")
    .style("display", "none");

  focus
    .append("line")
    .attr("class", "focus-line")
    .attr("y1", 0)
    .attr("y2", innerHeight);

  focus
    .append("circle")
    .attr(
      "class",
      "focus-point focus-price-point"
    )
    .attr("r", 5);

  focus
    .append("circle")
    .attr(
      "class",
      "focus-point focus-target-point"
    )
    .attr("r", 5);

  /*
   * A transparent rectangle captures pointer movement
   * across the full plotting area.
   */
  chart
    .append("rect")
    .attr("class", "tooltip-overlay")
    .attr("width", innerWidth)
    .attr("height", innerHeight)
    .attr("fill", "transparent")
    .on("pointerenter", function () {
      focus.style("display", null);
      tooltip.classed("is-visible", true);
    })
    .on("pointermove", function (event) {
      const pointer = d3.pointer(
        event,
        chart.node()
      );

      /*
       * Convert the horizontal pointer position back
       * into a date using the inverse x-scale.
       */
      const hoveredDate = xScale.invert(pointer[0]);

      const index = bisectDate(
        visibleData,
        hoveredDate
      );

      const observation = visibleData[index];

      if (!observation) {
        return;
      }

      const xPosition = xScale(observation.date);

      const priceYPosition = yScale(
        observation.stockPrice
      );

      const targetYPosition = yScale(
        observation.targetMedian
      );

      const targetPremium =
        (
          observation.targetMedian /
          observation.stockPrice -
          1
        ) * 100;

      /*
       * Move the tracking line and points to the
       * nearest observation.
       */
      focus
        .select(".focus-line")
        .attr("x1", xPosition)
        .attr("x2", xPosition);

      focus
        .select(".focus-price-point")
        .attr("cx", xPosition)
        .attr("cy", priceYPosition);

      focus
        .select(".focus-target-point")
        .attr("cx", xPosition)
        .attr("cy", targetYPosition);

      /*
       * Populate the HTML tooltip.
       */
      tooltip.html(`
        <p class="tooltip-date">
          ${formatDate(observation.date)}
        </p>

        <div class="tooltip-row">
          <span>Share price</span>
          <strong>
            ${formatCurrency(observation.stockPrice)}
          </strong>
        </div>

        <div class="tooltip-row">
          <span>Median target</span>
          <strong>
            ${formatCurrency(observation.targetMedian)}
          </strong>
        </div>

        <div class="tooltip-row">
          <span>Target range</span>
          <strong>
            ${formatCurrency(observation.targetLow)}
            –
            ${formatCurrency(observation.targetHigh)}
          </strong>
        </div>

        <div class="tooltip-row tooltip-premium-row">
          <span>Target premium</span>
          <strong>
            ${formatPercent(targetPremium)}%
          </strong>
        </div>
      `);

      positionTooltip(event, tooltip);
    })
    .on("pointerleave", function () {
      focus.style("display", "none");
      tooltip.classed("is-visible", false);
    });
}


// --------------------------------------------------
// 15. Position tooltip within chart container
// --------------------------------------------------

function positionTooltip(event, tooltip) {
  const container = document.querySelector(
    ".chart-container"
  );

  const containerBounds =
    container.getBoundingClientRect();

  const tooltipNode = tooltip.node();

  const pointerX =
    event.clientX - containerBounds.left;

  const pointerY =
    event.clientY - containerBounds.top;

  const spacing = 16;

  let tooltipX = pointerX + spacing;
  let tooltipY = pointerY + spacing;

  /*
   * Move the tooltip to the left of the pointer if
   * it would otherwise extend beyond the container.
   */
  if (
    tooltipX + tooltipNode.offsetWidth >
    containerBounds.width - 8
  ) {
    tooltipX =
      pointerX -
      tooltipNode.offsetWidth -
      spacing;
  }

  /*
   * Move the tooltip upward if it would extend below
   * the chart container.
   */
  if (
    tooltipY + tooltipNode.offsetHeight >
    containerBounds.height - 8
  ) {
    tooltipY =
      pointerY -
      tooltipNode.offsetHeight -
      spacing;
  }

  tooltip
    .style("left", `${tooltipX}px`)
    .style("top", `${tooltipY}px`);
}

// --------------------------------------------------
// 16. Legend
// --------------------------------------------------

function drawLegend(chart) {
  const legend = chart
    .append("g")
    .attr("class", "chart-legend")
    .attr(
      "transform",
      `translate(${innerWidth - 160}, -14)`
    );

  const legendItems = [
    {
      label: "Bear Stearns share price",
      className: "price-legend-line"
    },
    {
      label: "Median analyst target",
      className: "target-legend-line"
    }
  ];

  const item = legend
    .selectAll(".legend-item")
    .data(legendItems)
    .join("g")
    .attr("class", "legend-item")
    .attr(
      "transform",
      function (d, index) {
        return `translate(0,${index * 24})`;
      }
    );

  item
    .append("line")
    .attr("class", function (d) {
      return d.className;
    })
    .attr("x1", 0)
    .attr("x2", 28)
    .attr("y1", 0)
    .attr("y2", 0);

  item
    .append("text")
    .attr("x", 38)
    .attr("y", 4)
    .text(function (d) {
      return d.label;
    });
}


// --------------------------------------------------
// Update information-panel metrics
// --------------------------------------------------

function updatePanelMetrics(visibleData) {
  const firstObservation =
    visibleData[0];

  const finalObservation =
    visibleData[visibleData.length - 1];

  const targetPremium =
    (
      finalObservation.targetMedian /
      finalObservation.stockPrice -
      1
    ) * 100;

  d3.select("#period-value")
    .text(
      `${formatDate(firstObservation.date)}–` +
      `${formatDate(finalObservation.date)}`
    );

  d3.select("#stock-price-value")
    .text(
      formatCurrency(
        finalObservation.stockPrice
      )
    );

  d3.select("#target-value")
    .text(
      formatCurrency(
        finalObservation.targetMedian
      )
    );

  d3.select("#premium-value")
    .text(
      `${formatPercent(targetPremium)}%`
    );
}

// --------------------------------------------------
// Connect user actions to scene changes
// --------------------------------------------------

function wireSceneTriggers() {
  d3.selectAll(".chapter-card")
    .on("click", function () {
      /*
       * The data-scene attribute in index.html
       * identifies the requested narrative scene.
       */
      state.scene = this.dataset.scene;
      state.selectedDate = null;

      renderScene();

      document
        .querySelector(".visualization-section")
        .scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
    });

  d3.select("#overview-button")
    .on("click", function () {
      state.scene = "overview";
      state.selectedDate = null;

      renderScene();

      document
        .querySelector(".chapter-navigation")
        .scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
    });
}

// --------------------------------------------------
// 18. Error message
// --------------------------------------------------

function showDataError() {
  svg.selectAll("*").remove();

  svg
    .append("text")
    .attr("class", "chart-error")
    .attr("x", chartWidth / 2)
    .attr("y", chartHeight / 2)
    .attr("text-anchor", "middle")
    .text(
      "The visualization data could not be loaded."
    );
}