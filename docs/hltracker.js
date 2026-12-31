var database_server = "https://w00tguy.no-ip.org/hltracker/";
var stats_live_path = "stats/live/";
var stats_avg_path = "stats/avg/";
var stats_active_path = "stats/active/";
var stats_rank_path = "stats/rank/";
var g_server_data = null;
var g_server_list = [];
var g_server_stats = {};
var g_data_cache = {};

const FL_PCNT_TIME16 = 64;		// time delta is 16 bits and relative to the last stat
const FL_PCNT_TIME32 = 128;		// time is a 32 bit absoulte value
const PCNT_FL_MASK = (FL_PCNT_TIME16|FL_PCNT_TIME32);
const PCNT_UNREACHABLE = (PCNT_FL_MASK);
const FL_PCNT_EXTENDED = 1;		// set in an unreachable byte if the server is reachable and the next byte is the player count (> 63)

const RANK_STAT_INTERVAL = 60; // gaps between rank data points
const RANK_STAT_AVG_INTERVAL = 60*60; // gaps between rank data points in averaged data
var g_timeWindow = 60*60*24*14; // ignore stats older than this when generating graphs
var g_useAvgData = false;
var g_zoom = null; // {start, end} unix times of the region selected by dragging on a graph, applied to all graphs
const LIVE_STATS_MAX_AGE = 60*60*24*30; // the live stat files only hold the last 30 days of per-minute data
const ZOOM_MIN_SPAN = 60*10;
var g_graphMode = "players"; // "players" or "rank"

const FL_RANK_RANK16 = 64;		// rank is an absolute 16 bit value instead of a delta in this byte
const FL_RANK_TIME32 = 128;		// time is an absolute 32 bit value instead of a 16 bit delta
const FL_RANK_MASK = (FL_RANK_RANK16|FL_RANK_TIME32);
const RANK_SIGN_BIT = 32;		// sign bit of the rank delta
const RANK_GRAPH_MAX_POINTS = 1500; // rank graphs are sampled to at most this many points

var g_should_refresh_servers = false;
var auto_refresh = true;

const FL_SERVER_DEDICATED = 1;
const FL_SERVER_SECURE = 2;
const FL_SERVER_LINUX = 4;

var refreshInterval;
var jsonInterval;

var g_graphLineColor = "#d97400";
var g_serverLimit = 1000;

const countryCodes = {
    "AF": "Afghanistan",
    "AX": "Åland Islands",
    "AL": "Albania",
    "DZ": "Algeria",
    "AS": "American Samoa",
    "AD": "Andorra",
    "AO": "Angola",
    "AI": "Anguilla",
    "AQ": "Antarctica",
    "AG": "Antigua and Barbuda",
    "AR": "Argentina",
    "AM": "Armenia",
    "AW": "Aruba",
    "AU": "Australia",
    "AT": "Austria",
    "AZ": "Azerbaijan",
    "BS": "Bahamas",
    "BH": "Bahrain",
    "BD": "Bangladesh",
    "BB": "Barbados",
    "BY": "Belarus",
    "BE": "Belgium",
    "BZ": "Belize",
    "BJ": "Benin",
    "BM": "Bermuda",
    "BT": "Bhutan",
    "BO": "Bolivia",
    "BQ": "Bonaire, Sint Eustatius and Saba",
    "BA": "Bosnia and Herzegovina",
    "BW": "Botswana",
    "BR": "Brazil",
    "IO": "British Indian Ocean Territory",
    "BN": "Brunei Darussalam",
    "BG": "Bulgaria",
    "BF": "Burkina Faso",
    "BI": "Burundi",
    "CV": "Cabo Verde",
    "KH": "Cambodia",
    "CM": "Cameroon",
    "CA": "Canada",
    "KY": "Cayman Islands",
    "CF": "Central African Republic",
    "TD": "Chad",
    "CL": "Chile",
    "CN": "China",
    "CX": "Christmas Island",
    "CC": "Cocos (Keeling) Islands",
    "CO": "Colombia",
    "KM": "Comoros",
    "CG": "Congo",
    "CD": "Congo, Democratic Republic of the",
    "CK": "Cook Islands",
    "CR": "Costa Rica",
    "CI": "Côte d'Ivoire",
    "HR": "Croatia",
    "CU": "Cuba",
    "CW": "Curaçao",
    "CY": "Cyprus",
    "CZ": "Czechia",
    "DK": "Denmark",
    "DJ": "Djibouti",
    "DM": "Dominica",
    "DO": "Dominican Republic",
    "EC": "Ecuador",
    "EG": "Egypt",
    "SV": "El Salvador",
    "GQ": "Equatorial Guinea",
    "ER": "Eritrea",
    "EE": "Estonia",
    "SZ": "Eswatini",
    "ET": "Ethiopia",
    "FK": "Falkland Islands",
    "FO": "Faroe Islands",
    "FJ": "Fiji",
    "FI": "Finland",
    "FR": "France",
    "GF": "French Guiana",
    "PF": "French Polynesia",
    "GA": "Gabon",
    "GM": "Gambia",
    "GE": "Georgia",
    "DE": "Germany",
    "GH": "Ghana",
    "GI": "Gibraltar",
    "GR": "Greece",
    "GL": "Greenland",
    "GD": "Grenada",
    "GP": "Guadeloupe",
    "GU": "Guam",
    "GT": "Guatemala",
    "GG": "Guernsey",
    "GN": "Guinea",
    "GW": "Guinea-Bissau",
    "GY": "Guyana",
    "HT": "Haiti",
    "VA": "Vatican City",
    "HN": "Honduras",
    "HU": "Hungary",
    "IS": "Iceland",
    "IN": "India",
    "ID": "Indonesia",
    "IR": "Iran",
    "IQ": "Iraq",
    "IE": "Ireland",
    "IM": "Isle of Man",
    "IL": "Israel",
    "IT": "Italy",
    "JM": "Jamaica",
    "JP": "Japan",
    "JE": "Jersey",
    "JO": "Jordan",
    "KZ": "Kazakhstan",
    "KE": "Kenya",
    "KI": "Kiribati",
    "KR": "South Korea",
    "KW": "Kuwait",
    "KG": "Kyrgyzstan",
    "LA": "Laos",
    "LV": "Latvia",
    "LB": "Lebanon",
    "LS": "Lesotho",
    "LR": "Liberia",
    "LY": "Libya",
    "LI": "Liechtenstein",
    "LT": "Lithuania",
    "LU": "Luxembourg",
    "MG": "Madagascar",
    "MW": "Malawi",
    "MY": "Malaysia",
    "MV": "Maldives",
    "ML": "Mali",
    "MT": "Malta",
    "MH": "Marshall Islands",
    "MQ": "Martinique",
    "MR": "Mauritania",
    "MU": "Mauritius",
    "MX": "Mexico",
    "FM": "Micronesia",
    "MD": "Moldova",
    "MC": "Monaco",
	"MK": "North Macedonia",
    "MN": "Mongolia",
    "ME": "Montenegro",
    "MA": "Morocco",
    "MZ": "Mozambique",
    "MM": "Myanmar",
    "NA": "Namibia",
    "NR": "Nauru",
    "NP": "Nepal",
    "NL": "Netherlands",
    "NZ": "New Zealand",
    "NI": "Nicaragua",
    "NE": "Niger",
    "NG": "Nigeria",
    "NO": "Norway",
    "OM": "Oman",
    "PK": "Pakistan",
    "PW": "Palau",
    "PS": "Palestine",
    "PA": "Panama",
    "PG": "Papua New Guinea",
    "PY": "Paraguay",
    "PE": "Peru",
    "PH": "Philippines",
    "PL": "Poland",
    "PT": "Portugal",
    "QA": "Qatar",
    "RO": "Romania",
    "RU": "Russia",
    "RW": "Rwanda",
    "WS": "Samoa",
    "SA": "Saudi Arabia",
    "SN": "Senegal",
    "RS": "Serbia",
    "SG": "Singapore",
    "SK": "Slovakia",
    "SI": "Slovenia",
    "ZA": "South Africa",
    "ES": "Spain",
    "LK": "Sri Lanka",
    "SE": "Sweden",
    "CH": "Switzerland",
    "SY": "Syria",
    "TW": "Taiwan",
    "TJ": "Tajikistan",
    "TH": "Thailand",
    "TR": "Turkey",
    "TM": "Turkmenistan",
    "UA": "Ukraine",
    "AE": "United Arab Emirates",
    "GB": "United Kingdom",
    "US": "United States",
    "UY": "Uruguay",
    "UZ": "Uzbekistan",
    "VE": "Venezuela",
    "VN": "Vietnam",
    "YE": "Yemen",
    "ZM": "Zambia",
    "ZW": "Zimbabwe"
};

function fetchTextFile(path, callback) {
	var httpRequest = new XMLHttpRequest();
	httpRequest.onreadystatechange = function() {
		if (httpRequest.readyState === 4 && httpRequest.status === 200 && callback) {
			callback(httpRequest.responseText);
		}
	};
	httpRequest.open('GET', path + '?nocache=' + (new Date()).getTime());
	httpRequest.send();
}

function fetchBinaryFile(path, callback) {
	var httpRequest = new XMLHttpRequest();
	httpRequest.onreadystatechange = function() {
		if (httpRequest.readyState === 4 && httpRequest.status === 200 && callback) {
			var fileReader = new FileReader();

			fileReader.onload = function (event) {
				if (event.target.readyState === FileReader.DONE) {
					// The ArrayBuffer containing the Blob's data is available in event.target.result
					var arrayBuffer = event.target.result;

					// Pass the ArrayBuffer to the callback
					callback(arrayBuffer);
				}
			};
			
			fileReader.readAsArrayBuffer(httpRequest.response);
		} else if (httpRequest.readyState === 4 && callback) {
			callback(null);
		}
	};
	httpRequest.open('GET', path + '?nocache=' + (new Date()).getTime());
	httpRequest.responseType = "blob";
	httpRequest.send();
}

function fetchJSONFile(path, callback) {
	fetchTextFile(path, function(data) {
		try {
			callback(JSON.parse(data));
		} catch(e) {
			console.error("Failed to load JSON file: " + path +"\n\n", e);
			
			var loader = document.getElementsByClassName("site-loader")[0];
			loader.classList.remove("loader");
			loader.innerHTML = "Failed to load file: " + path + "<br><br>" + e;
		}
	});
}

function rankCompare(a, b) {
	let rankA = g_server_data["servers"][a]["rank"];
	let rankB = g_server_data["servers"][b]["rank"];
	
	if (rankA > rankB) {
		return -1;
	} else if (rankB > rankA) {
		return 1;
	}
	
	return 0;
}

// the time range, sampling interval and data file the graphs currently display
function get_graph_view() {
	let now = Math.round(new Date().getTime() / 1000);
	let view;
	if (g_zoom) {
		let avg = (g_zoom.end - g_zoom.start) > LIVE_STATS_MAX_AGE;
		let path = avg ? stats_avg_path : (g_zoom.start >= now - LIVE_STATS_MAX_AGE ? stats_live_path : stats_active_path);
		view = {start: g_zoom.start, end: g_zoom.end, avg: avg, path: path};
	} else {
		view = {start: now - g_timeWindow, end: now, avg: g_useAvgData, path: g_useAvgData ? stats_avg_path : stats_live_path};
	}
	let interval = view.avg ? RANK_STAT_AVG_INTERVAL : RANK_STAT_INTERVAL;
	view.points = Math.max(1, Math.round((view.end - view.start) / interval));
	view.interval = (view.end - view.start) / view.points;
	return view;
}

// times between start and end to label on the x axis, in hours, days, months or years
// depending on the span, with at most maxLabels labels
function get_time_ticks(start, end, maxLabels) {
	const HOUR = 3600, DAY = 86400;
	const span = end - start;
	let steps;
	if (span <= 3.5*DAY) { // 24h, 3d: hours, with the day of the week at midnight
		steps = [["hour", 1, HOUR], ["hour", 2, 2*HOUR], ["hour", 3, 3*HOUR], ["hour", 6, 6*HOUR], ["hour", 12, 12*HOUR]];
	} else if (span <= 15*DAY) { // 7d, 14d: every day
		steps = [["day", 1, DAY]];
	} else if (span <= 45*DAY) { // 1mo: every Monday
		steps = [["day", 7, 7*DAY]];
	} else if (span <= 2.5*365*DAY) { // first of each month
		steps = [["month", 1, 30*DAY], ["month", 2, 61*DAY], ["month", 3, 91*DAY], ["month", 6, 182*DAY], ["year", 1, 365*DAY]];
	} else { // years only
		steps = [["year", 1, 365*DAY], ["year", 2, 730*DAY], ["year", 5, 1826*DAY], ["year", 10, 3652*DAY]];
	}
	let s = steps.find(s => span / s[2] <= maxLabels) || steps[steps.length-1];
	let unit = s[0], step = s[1];
	
	// first boundary at or after the start, in local time
	let d = new Date(start*1000);
	d.setMinutes(0, 0, 0);
	if (unit != "hour") d.setHours(0);
	if (unit == "month" || unit == "year") d.setDate(1);
	if (unit == "year") d.setMonth(0);
	let advance = function(n) {
		if (unit == "hour") d.setHours(d.getHours() + n);
		else if (unit == "day") d.setDate(d.getDate() + n);
		else if (unit == "month") d.setMonth(d.getMonth() + n);
		else d.setFullYear(d.getFullYear() + n);
	};
	let aligned = function() {
		if (unit == "hour") return d.getHours() % step == 0;
		if (unit == "month") return d.getMonth() % step == 0;
		if (unit == "year") return d.getFullYear() % step == 0;
		if (step == 7) return d.getDay() == 1; // Mondays
		return true;
	};
	while (d.getTime()/1000 < start || !aligned()) advance(1);
	
	let ticks = [];
	for (; d.getTime()/1000 <= end && ticks.length < 100; advance(step)) {
		let label;
		if (unit == "hour") {
			label = d.getHours() == 0 ? d.toLocaleDateString(undefined, {weekday: 'short'})
									  : d.toLocaleTimeString(undefined, {hour: 'numeric', hour12: true});
		} else if (unit == "day" && step == 1) {
			label = d.toLocaleDateString(undefined, {weekday: 'short'}) + " " + d.getDate();
		} else if (unit == "day") {
			label = d.toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
		} else if (unit == "month") {
			label = d.getMonth() == 0 ? "" + d.getFullYear() : d.toLocaleDateString(undefined, {month: 'short'});
		} else {
			label = "" + d.getFullYear();
		}
		ticks.push({time: d.getTime()/1000, label: label});
	}
	return ticks;
}

function format_zoom_range(start, end) {
	let opts = (end - start) <= 60*60*24*2
		? {month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true}
		: {year: 'numeric', month: 'short', day: 'numeric'};
	return new Date(start*1000).toLocaleString(undefined, opts) + " - " + new Date(end*1000).toLocaleString(undefined, opts);
}

function set_zoom(zoom) {
	g_zoom = zoom;
	reload_charts();
}

function renderGraph(serverid) {	
	let datapoints = g_server_stats[serverid]["data"];
	let viewStart = g_server_stats[serverid]["start"];
	let viewEnd = g_server_stats[serverid]["end"];
	let viewSpan = viewEnd - viewStart;
	let viewAvg = g_server_stats[serverid]["avg"];
	
	var row = document.getElementsByClassName("server-content-row " + serverid)[0];
	var chart = row.getElementsByClassName("chart")[0];
	
	var showPlayers = document.getElementById("show_players").checked;
	var playerListWidth = showPlayers ? 240 : 0;
	
	var chartg = row.getElementsByClassName("chartg")[0];
	var chartWidthPad = 30;
	var chartHeightPad = 21; // below the chart area, with room for the time labels
	var chartTopPad = 10;
	var svgWidth = row.offsetWidth - (20 + playerListWidth);
	var chartWidth = svgWidth - (chartWidthPad);
	var svgHeight = chart.getAttribute("height");
	var chartHeight = svgHeight - chartHeightPad - chartTopPad;
	
	chart.setAttribute("width", svgWidth + "px");
	chart.setAttribute("viewBox", "0 " + -svgHeight + " " + svgWidth + " " + svgHeight);
	
	var rankMode = g_graphMode == "rank";
	var xScale = chartWidth / (datapoints.length);
	
	// maps a data value to a height above the bottom of the chart area
	var valueToY;
	var yTicks = [];
	if (rankMode) {
		// rank 1 at the top, worst rank in the time window at the bottom
		let worstRank = 2;
		for (let i = 0; i < datapoints.length; i++) {
			worstRank = Math.max(worstRank, datapoints[i]);
		}
		let steps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
		let step = steps.find(s => Math.ceil(worstRank / s) <= 4) || 50000;
		let maxRank = Math.max(2, Math.ceil(worstRank / step) * step);
		valueToY = function(rank) { return (maxRank - rank) / (maxRank - 1) * chartHeight; };
		yTicks.push(1);
		for (let r = step; r <= maxRank; r += step) {
			if (r > 1) yTicks.push(r);
		}
	} else {
		// 32 players tall, unless modded servers had more than that in the time window
		let maxPlayers = 32;
		for (let i = 0; i < datapoints.length; i++) {
			while (datapoints[i] > maxPlayers) {
				maxPlayers *= 2;
			}
		}
		let yScale = chartHeight / maxPlayers;
		valueToY = function(players) { return players * yScale; };
		yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => f * maxPlayers);
	}
	
	// horizontal lines
	var html = ""; // assigned to chartg once at the end, because each innerHTML += re-parses everything
	for (let t = 0; t < yTicks.length; t++) {
		let y = valueToY(yTicks[t]) + chartHeightPad;
		var start = chartWidthPad-5 + "," + y;
		var end = (chartWidth+chartWidthPad) + "," + y;
		var barpoints = start + " " + end;
		var polyline = '<polyline fill="none" stroke="#444" stroke-width="1" points="' + barpoints + '"/>';
		html += polyline;
		
		html += '<text x="' + (chartWidthPad-10) + '" y="' + -y + '" fill="#ddd" transform="scale(1,-1)">' + yTicks[t] + '</text>';
	}
	
	// vertical borders
	{
		var start = chartWidthPad + "," + chartHeightPad;
		var end = chartWidthPad + "," + (chartHeightPad+chartHeight);
		var polyline = '<polyline fill="none" stroke="#444" stroke-width="1" points="' + start + " " + end + '"/>';
		html += polyline;
		
		var start = (chartWidth+chartWidthPad-1) + "," + chartHeightPad;
		var end = (chartWidth+chartWidthPad-1) + "," + (chartHeightPad+chartHeight);
		var polyline = '<polyline fill="none" stroke="#444" stroke-width="1" points="' + start + " " + end + '"/>';
		html += polyline;
	}
	
	// time labels along the x axis
	{
		let ticks = get_time_ticks(viewStart, viewEnd, Math.max(2, Math.floor(chartWidth / 70)));
		for (let k = 0; k < ticks.length; k++) {
			let x = chartWidthPad + (ticks[k].time - viewStart) / viewSpan * chartWidth;
			html += '<polyline fill="none" stroke="#2a2a2a" stroke-width="1" points="' + x + ',' + chartHeightPad + ' ' + x + ',' + (chartHeightPad+chartHeight) + '"/>';
			html += '<polyline fill="none" stroke="#444" stroke-width="1" points="' + x + ',' + (chartHeightPad-4) + ' ' + x + ',' + chartHeightPad + '"/>';
			if (x > chartWidthPad + 12 && x < chartWidthPad + chartWidth - 12) {
				html += '<text x="' + x + '" y="' + -(chartHeightPad-10) + '" fill="#aaa" transform="scale(1,-1)" style="text-anchor: middle; font-size: 11px;">' + ticks[k].label + '</text>';
			}
		}
	}
	
	let unreachablePeriods = [];
	let unreachableStart = -1;
	let unreachableWasProgramRestart = false;
	
	// data points
	// player mode: -1 = unreachable, -2 = stat collector not running
	// rank mode: 0 = not ranked (no players during the ranking period)
	var lines = [];
	var points = "";
	for (let i = 0; i < datapoints.length; i++) {
		let value = datapoints[i];
		if (datapoints[i] == -3) {
			continue; // no data yet
		}
		
		let isGap = rankMode ? value <= 0 : value < 0;
		if (isGap) {
			if (!rankMode) {
				value = 0;
			}
			if (unreachableStart == -1) {
				unreachableStart = i;
				unreachableWasProgramRestart = datapoints[i] == -2;
			}
		}
		if (unreachableStart != -1 && (!isGap || i == datapoints.length-1)) {
			let xStart = chartWidthPad + unreachableStart*xScale;
			let rectW = (chartWidthPad + (i-1)*xScale) - xStart;
			let rect = '<rect x="' + xStart + '" y="' + chartHeightPad + '" width="' + rectW 
						+ '" height="' + chartHeight;
			
			if (rankMode) {
				rect += '" fill="#333"><title>The server was not ranked during this time (no players during the ranking period).</title></rect>';
			} else if (unreachableWasProgramRestart) {
				rect += '" fill="#444"><title>The stat collector was not running for some or all of this time.</title></rect>';
			} else {
				rect += '" fill="#600"><title>The server was unreachable during this time.</title></rect>';
			}
			
			unreachablePeriods.push(rect);
			html += rect;
			unreachableStart = -1;
		}
		
		if (rankMode && isGap) {
			// break the line while unranked
			if (points) lines.push(points);
			points = "";
			continue;
		}
		
		if (rankMode && i > 0 && i < datapoints.length-1 && datapoints[i-1] == value && datapoints[i+1] == value) {
			continue;
		}
		
		points += " " + (chartWidthPad + i*xScale) + "," + (chartHeightPad + valueToY(value));
	}
	if (points) lines.push(points);
	for (let l = 0; l < lines.length; l++) {
		var polyline = '<polyline fill="none" stroke="' + g_graphLineColor + '" stroke-width="1" points="' + lines[l] + '"/>';
		html += polyline;
	}
	
	html += '<rect class="zoom-select hidden" x="0" y="' + chartHeightPad + '" width="0" height="' + chartHeight + '" fill="#fff" fill-opacity="0.15"/>';
	if (g_zoom) {
		html += '<text class="zoom-label" x="' + (chartWidth+chartWidthPad-6) + '" y="' + -(chartHeightPad+chartHeight-10) 
			+ '" fill="#aaa" transform="scale(1,-1)"><title>Click or double-click the graph to reset the zoom</title>' 
			+ format_zoom_range(viewStart, viewEnd) + '  [reset zoom]</text>';
	}
	html += '<polyline class="hover-line" fill="none" stroke="#888" stroke-width="1" points="0 0 0 0"/>';
	chartg.innerHTML = html;
	let hoverline = chartg.getElementsByClassName("hover-line")[0];
	
	// x position in the svg -> unix time
	let chartXToTime = function(x) {
		return viewStart + Math.min(Math.max((x - chartWidthPad) / chartWidth, 0), 1) * viewSpan;
	};
	let mouseToChartX = function(event) {
		return Math.min(Math.max(event.clientX - chart.getBoundingClientRect().left, chartWidthPad), chartWidth + chartWidthPad);
	};
	
	// click and drag to zoom in on a region of time
	chart.onmousedown = function(event) {
		if (event.button != 0) {
			return;
		}
		event.preventDefault(); // no text selection while dragging
		if (event.target.classList.contains("zoom-label")) {
			set_zoom(null);
			return;
		}
		
		let dragStartX = mouseToChartX(event);
		let onMove = function(event) {
			let x = mouseToChartX(event);
			let rect = chart.getElementsByClassName("zoom-select")[0];
			if (rect) {
				rect.classList.remove("hidden");
				rect.setAttribute("x", Math.min(x, dragStartX));
				rect.setAttribute("width", Math.abs(x - dragStartX));
			}
		};
		let onUp = function(event) {
			document.removeEventListener("mousemove", onMove);
			document.removeEventListener("mouseup", onUp);
			let rect = chart.getElementsByClassName("zoom-select")[0];
			if (rect) {
				rect.classList.add("hidden");
			}
			
			let x = mouseToChartX(event);
			if (Math.abs(x - dragStartX) < 3) {
				return; // just a click
			}
			let start = chartXToTime(Math.min(x, dragStartX));
			let end = chartXToTime(Math.max(x, dragStartX));
			if (end - start < ZOOM_MIN_SPAN) {
				let mid = (start + end) / 2;
				start = mid - ZOOM_MIN_SPAN/2;
				end = mid + ZOOM_MIN_SPAN/2;
			}
			set_zoom({start: Math.round(start), end: Math.round(end)});
		};
		document.addEventListener("mousemove", onMove);
		document.addEventListener("mouseup", onUp);
	};
	chart.ondblclick = function(event) {
		if (g_zoom) {
			set_zoom(null);
		}
	};
	let hoverInfo = document.getElementById("hover-tooltip");
	
	chart.onmousemove = function(event) {
		const mouseX = event.clientX + 2; // don't place exactly on cursor so tooltips still work
		const lineX = Math.min(Math.max(mouseX - chart.getBoundingClientRect().left, chartWidthPad), svgWidth-1);
		const relativeX = lineX - chartWidthPad;
		const percentX = 1.0 - (relativeX / (chartWidth-1));
		const hoverSeconds = chartXToTime(lineX);
		const hoverIdx = Math.min(Math.max(Math.floor(relativeX / chartWidth * datapoints.length), 0), datapoints.length-1);
		const hoverDate = new Date(hoverSeconds*1000);
		
		hoverline.classList.remove("hidden");
		hoverInfo.classList.remove("hidden");
		
		if (viewSpan <= 43200*60) { // 30d or less
			hoverInfo.textContent = hoverDate.toLocaleTimeString(undefined, {
				weekday: 'short', 
				month: 'short', 
				day: 'numeric',
				hour: 'numeric', 
				minute: 'numeric',
				hour12: true
			});
			
			if (!rankMode && !viewAvg) {
				let players = Math.max(0, datapoints[hoverIdx]);
				hoverInfo.innerHTML += "<br>" + "Players: " + players;
			}
		} else if (viewSpan < 518400*60) { // 1y or less
			hoverInfo.textContent = hoverDate.toLocaleString(undefined, {
				weekday: 'short', 
				year: 'numeric', 
				month: 'short', 
				day: 'numeric'
			});
		}
		else {
			hoverInfo.textContent = hoverDate.toLocaleString(undefined, {
				year: 'numeric', 
				month: 'short', 
				day: 'numeric'
			});
		}
		
		if (rankMode) {
			// ranks aren't averaged, so they're shown for every time window
			let rank = datapoints[hoverIdx];
			hoverInfo.innerHTML += "<br>" + (rank > 0 ? "Rank: " + rank : (rank == -3 ? "No rank data" : "Not ranked"));
		}
		
		hoverline.setAttribute("points", lineX + " 0 " + lineX + " 512");
		
		hoverInfo.style.top = (chart.getBoundingClientRect().top - 5) + 'px';
		
		if (percentX > 0.2) {
			hoverInfo.style.left = (lineX + chart.getBoundingClientRect().left + 5) + 'px';
			hoverInfo.style.removeProperty("right");
		} else {
			hoverInfo.style.right = (chart.getBoundingClientRect().right - (lineX - (20 + playerListWidth))) + 'px';
			hoverInfo.style.removeProperty("left");
		}
	};
	row.onmouseout = function(event) {
		if (!row.contains(event.relatedTarget)) {
			hoverInfo.classList.add("hidden");
			hoverline.classList.add("hidden");
		}
	};

	let dataView = g_server_stats[serverid]["dataView"];
	console.log("plot " + datapoints.length + " points (" + (dataView ? dataView.byteLength : 0) + " bytes)");
}

function updatePlayerTable(serverid) {
	var sv_row = document.getElementsByClassName("server-content-row " + serverid)[0];
	var plist = sv_row.getElementsByClassName("player-list")[0].querySelector('tbody');
	var phead = sv_row.getElementsByClassName("player-header")[0];
	
	let sv_dat = g_server_data["servers"][serverid];
	let player_data = sv_dat["a2s"];
	
	plist.innerHTML = "";
	
	if (!player_data || !player_data.length) {
		let row = plist.insertRow(plist.rows.length);
		row.innerHTML = '<tr class="player-row"><td class="player-name"></td><td class="player-score"></td><td class="player-time"></td></tr>';
		
		if (!player_data) {
			sv_row.getElementsByClassName("a2s-fail")[0].classList.remove("hidden");
		} else {
			sv_row.getElementsByClassName("a2s-empty")[0].classList.remove("hidden");
		}
		
		phead.textContent = "0 Players";
		return;
	}
	
	var botCount = sv_dat["bots"];
	var plrCount = player_data.length - botCount;
	
	phead.textContent = plrCount + " Players";

	if (plrCount <= 0) {
		phead.textContent = botCount + " Bots";
	}
	else if (botCount > 0)
		phead.textContent += " + " + botCount + " Bots";
	
	let player_data_sorted = [];
	
	for (let i = 0; i < player_data.length; i++) {
		let dat = player_data[i];
		let parts = dat.split(/\\/);
		let name = parts[0];
		let score = parts[1];
		let time = format_age(parts[2], true, false);
		let timeTool = format_age(parts[2], false, true);
		
		player_data_sorted.push({name: name, score: score, time: time, timeTool: timeTool});
	}
	
	player_data_sorted.sort((a, b) => {
		if (a.score !== b.score) {
			return b.score - a.score;
		}
		return a.name.localeCompare(b.name); // alphabetical if scores equal
	});
	
	for (let i = 0; i < player_data.length; i++) {
		let dat = player_data_sorted[i];
		let name = dat["name"];
		let score = dat["score"];
		let time = dat["time"];
		let timeTool = dat["timeTool"];
		
		let row = plist.insertRow(plist.rows.length);
		row.innerHTML = '<tr class="player-row"><td class="player-name"></td><td class="player-score" title="' + score + '">' + score + '</td><td class="player-time" title="' + timeTool + '">' + time + '</td></tr>';
		
		let playerName = row.getElementsByClassName("player-name")[0];
		playerName.textContent = name;
		playerName.title = name;
	}
}

function format_age(secondsPassed, oneUnitOnly, longUnits) {
	let seconds = secondsPassed;
	let minutes = Math.floor(secondsPassed / 60);
	let hours = Math.floor(secondsPassed / (60*60));
	let days = Math.floor(secondsPassed / (60*60*24));
	
	let dayUnit = longUnits ? " days" : "d";
	let hourUnit = longUnits ? " hours" : "h";
	let minuteUnit = longUnits ? " minutes" : "m";
	let secondUnit = longUnits ? " seconds" : "s";
	let separator = longUnits ? ", " : " ";
	let minUnit = oneUnitOnly ? 2 : 1;
	
	if (days > 2 || (!oneUnitOnly && days > 0)) {
		if (oneUnitOnly) {
			return "" + days + dayUnit;
		} else {
			return "" + days + dayUnit + separator + (hours % 24) + hourUnit;
		}
	}
	else if (hours > 2) {
		return "" + hours + hourUnit;
	}
	else if (minutes > 2) {
		return "" + minutes + minuteUnit;
	}
	else {
		return "" + seconds + secondUnit;
	}
}


function parseStatFile(serverid, dataView) {	
	let offset = 0;
	
	const version = dataView.getUint32(offset, true);
	offset += 4;
	
	const magicBytes = [];
	for (let i = 0; i < 4; i++) {
		magicBytes.push(dataView.getUint8(offset, true));
		offset++;
	}
	let magic = new TextDecoder('utf-8').decode(new Uint8Array(magicBytes));
	
	if (version != 1) {
		console.error("Invalid stat file version: " + version + " != " + 1);
		return;
	}
	
	if (magic != "SVTK") {
		console.error("Invalid stat file magic bytes: " + magic + " != SVTK");
		return;
	}
	
	let view = get_graph_view();
	let rankDataPoints = [];
	let playerCount = 0;
	let rankStartTime = view.start;
	let nextRankTime = rankStartTime;
	let statTime = 0;
	let lastStatTime = 0;
	let lastUnreachable = false;
	let lastUnreachableWasProgramRestart = false;
	let historyStarted = false;
	let interval = view.interval;
	let expectedRankDatapoints = view.points;
	
	while (offset < dataView.byteLength) {
		let stat = dataView.getUint8(offset, true);
		offset += 1;
		
		let flags = stat & PCNT_FL_MASK;
		let newPlayerCount = 0;
		let unreachable = false;
		
		if ((stat & PCNT_FL_MASK) == PCNT_UNREACHABLE) {
			flags = (stat << 2) & PCNT_FL_MASK;
			if (stat & FL_PCNT_EXTENDED) {
				newPlayerCount = dataView.getUint8(offset, true);
				offset += 1;
			} else {
				unreachable = true;
			}
			if (stat & 0x0f & ~FL_PCNT_EXTENDED) {
				console.log("Invalid flags in unreachable byte " + stat);
			}
		}
		else {
			newPlayerCount = stat & ~PCNT_FL_MASK;
		}

		if (flags & FL_PCNT_TIME32) {
			let newTime = dataView.getUint32(offset, true);
			offset += 4;
			statTime = newTime;
		}
		else if (flags & FL_PCNT_TIME16) {
			let delta = dataView.getUint16(offset, true);
			offset += 2;
			statTime += delta;
		}
		else {
			let delta = dataView.getUint8(offset, true);
			offset += 1;
			statTime += delta;
		}

		while (statTime >= nextRankTime) { // back-fill gaps in data with last known player count
			if (!historyStarted) {
				rankDataPoints.push(-3);
			} else if (lastUnreachable && lastUnreachableWasProgramRestart) {
				rankDataPoints.push(-2);
			} else if (lastUnreachable) {
				rankDataPoints.push(-1);
			} else {
				rankDataPoints.push(playerCount);
			}
			
			nextRankTime = rankStartTime + rankDataPoints.length * interval;
		}

		playerCount = newPlayerCount;
		lastUnreachable = unreachable;
		if (unreachable) {
			// program writes an unreachable stat at the same time as the last data point when restarted
			lastUnreachableWasProgramRestart = lastStatTime == statTime;
		}
		lastStatTime = statTime;
		historyStarted = true;
		
		if (rankDataPoints.length >= expectedRankDatapoints) {
			break; // past the end of the view
		}
	}
	
	while (rankDataPoints.length < expectedRankDatapoints) { // back-fill gaps in data with last known player count
		if (lastUnreachable && lastUnreachableWasProgramRestart) {
			rankDataPoints.push(-2);
		} else if (lastUnreachable) {
			rankDataPoints.push(-1);
		} else {
			rankDataPoints.push(playerCount);
		}
		
		nextRankTime = rankStartTime + rankDataPoints.length * interval;
	}
	rankDataPoints.length = expectedRankDatapoints;
	
	g_server_stats[serverid] = {
		data: rankDataPoints,
		dataView: dataView,
		start: view.start,
		end: view.end,
		avg: view.avg
	}
}

function parseRankFile(serverid, dataView) {
	// Ranks change at most once per rank update (hourly), so sample a fixed number of points
	// across the window instead of one per minute/hour. Fewer points keeps redraws fast.
	let view = get_graph_view();
	let numDataPoints = Math.max(1, Math.min(Math.round((view.end - view.start) / RANK_STAT_INTERVAL), RANK_GRAPH_MAX_POINTS));
	let interval = (view.end - view.start) / numDataPoints;
	let startTime = view.start;
	
	// rank changes, in time order
	let changes = [];
	
	// no file means the server has never been ranked
	if (dataView) {
		let offset = 0;
		const version = dataView.getUint32(offset, true);
		offset += 4;
		let magic = new TextDecoder('utf-8').decode(new Uint8Array(dataView.buffer, dataView.byteOffset + offset, 4));
		offset += 4;
		
		if (version != 1) {
			console.error("Invalid rank file version: " + version + " != " + 1);
		} else if (magic != "SVRK") {
			console.error("Invalid rank file magic bytes: " + magic + " != SVRK");
		} else {
			let rank = 0;
			let time = 0;
			
			while (offset < dataView.byteLength) {
				let rankByte = dataView.getUint8(offset);
				offset += 1;
				
				if (rankByte & FL_RANK_RANK16) {
					rank = dataView.getUint16(offset, true);
					offset += 2;
				} else {
					let delta = rankByte & ~FL_RANK_MASK;
					if (delta & RANK_SIGN_BIT) {
						delta -= 64; // 6 bit two's complement
					}
					rank += delta;
				}
				
				if (rankByte & FL_RANK_TIME32) {
					time = dataView.getUint32(offset, true);
					offset += 4;
				} else {
					time += dataView.getUint16(offset, true);
					offset += 2;
				}
				
				changes.push({time: time, rank: rank});
			}
		}
	}
	
	// sample the rank at each data point (-3 = no data yet)
	let rankDataPoints = new Array(numDataPoints);
	let rank = -3;
	let c = 0;
	for (let i = 0; i < numDataPoints; i++) {
		let t = startTime + i*interval;
		while (c < changes.length && changes[c].time <= t) {
			rank = changes[c].rank;
			c++;
		}
		rankDataPoints[i] = rank;
	}
	
	g_server_stats[serverid] = {
		data: rankDataPoints,
		dataView: dataView,
		start: view.start,
		end: view.end,
		avg: false
	}
}

function parseGraphFile(serverid, dataView) {
	if (g_graphMode == "rank") {
		parseRankFile(serverid, dataView);
	} else {
		parseStatFile(serverid, dataView);
	}
	if (g_server_stats[serverid]) {
		g_server_stats[serverid].path = get_graph_data_path(serverid);
	}
}

// draw from the data already loaded, unless the view now needs a different data file
function redraw_graph(serverid) {
	let stats = g_server_stats[serverid];
	if (stats && stats.path == get_graph_data_path(serverid)) {
		parseGraphFile(serverid, stats.dataView);
		renderGraph(serverid);
	} else {
		fetch_graph(serverid);
	}
}

function get_graph_data_path(serverid) {
	if (g_graphMode == "rank") {
		return database_server + stats_rank_path + serverid + ".dat";
	}
	return database_server + get_graph_view().path + serverid + ".dat";
}

function fetch_graph(serverid) {
	let datpath = get_graph_data_path(serverid);
	
	if (datpath in g_data_cache) {
		console.log("Use cached: " + datpath);
		parseGraphFile(serverid, g_data_cache[datpath]);
		renderGraph(serverid);
	} else {
		console.log("Fetch: " + datpath);
		let mode = g_graphMode;
		fetchBinaryFile(datpath, function(data) {
			if (mode != g_graphMode || datpath != get_graph_data_path(serverid)) {
				return; // graph mode or zoom changed while fetching
			}
			if (data) {
				g_data_cache[datpath] = new DataView(data);
				parseGraphFile(serverid, g_data_cache[datpath]);
				renderGraph(serverid);
			} else if (mode == "rank") {
				// servers that were never ranked have no rank file
				g_data_cache[datpath] = null;
				parseGraphFile(serverid, null);
				renderGraph(serverid);
			} else {
				console.error("Failed to fetch graph data");
			}
		});
	}	
}

function clear_cache(serverid) {
	let datpath = get_graph_data_path(serverid);
	
	delete g_data_cache[datpath];
	delete g_server_stats[serverid];
	console.log("Cleared cache for " + serverid);
}

function expand_server_row(serverid, redraw, no_save_settings) {
	var expand_content = document.getElementsByClassName("server-content-row " + serverid)[0];
	var expand_row = document.querySelector(".server-row[serverid='" + serverid + "']");
	
	if (!expand_content) {
		return; // server deleted
	}
	
	expand_content.classList.add("expanded");
	expand_row.classList.add("expanded");
	
	if (redraw) {
		redraw_graph(serverid);
		
		updatePlayerTable(serverid);
	}
	
	if (!no_save_settings)
		save_settings();
}

function update_table() {
	var servers = g_server_data["servers"];
	var table_body = document.getElementsByClassName("server-table-body")[0];
	var row_template = document.getElementsByClassName("row-template")[0];
	var expand_content_template = document.getElementsByClassName("server-content-row-template")[0];
	var showOfflineServers = document.getElementById("filter_offline").checked;
	var showDeadServers = document.getElementById("filter_dead").checked;
	var hideCollapsedServers = document.getElementById("filter_collapsed").checked;
	
	var reload_graph_keys = [];
	
	var contentDiv = document.getElementsByClassName("content-container")[0];
	var oldScrollPos = contentDiv.scrollTop;
	
	var oldRows = document.getElementsByClassName("server-content-row");
	for (var i = 0; i < oldRows.length; i++) {
		if (oldRows[i].classList.contains("expanded")) {
			reload_graph_keys.push(oldRows[i].getAttribute("key"));
		}
	}
	
	if (reload_graph_keys.length == 0) {
		document.getElementById("filter_collapsed").disabled = true;
		hideCollapsedServers = false;
	} else {
		document.getElementById("filter_collapsed").disabled = false;
	}
	
	table_body.textContent = "";
	
	g_server_list = [];
	for (let key in servers) {
		g_server_list.push(key);
	}
	g_server_list.sort(rankCompare);
	
	var updateTime = g_server_data["lastUpdateTime"];
	
	var addedRows = 0;
	
	for (var i = 0; i < g_server_list.length && i < g_serverLimit; i++) {
		var key = g_server_list[i];
		
		var offlineTime = Math.round((updateTime - servers[key]["time"]) / 60);
		var playerHours = servers[key]["rank"] / 60;
		
		if (!showOfflineServers && offlineTime > 0) {
			continue;
		}
		
		if (!showDeadServers && playerHours < 14) {
			continue;
		}
		
		if (hideCollapsedServers && reload_graph_keys.indexOf(key) == -1) {
			addedRows++;
			continue;
		}
		
		var row = row_template.cloneNode(true);
		var classodd = addedRows % 2 ? "odd" : "even";
		var gameClass = document.getElementById("game_selector").value;
		var cnText = ', ' + countryCodes[servers[key]["country"]];
		if (servers[key]["country"] == 'XX')
			cnText = '';
		var locText = servers[key]["region"] + cnText;
		row.setAttribute("class", "row server-row " + classodd + " " + gameClass);
		row.setAttribute("serverid", key);
		row.getElementsByClassName("rank-cell")[0].textContent = addedRows+1;
		row.getElementsByClassName("rank-cell")[0].title = playerHours.toLocaleString(undefined, { maximumFractionDigits: 0  }) + " player hours";
		row.getElementsByClassName("name-cell")[0].textContent = servers[key]["name"];
		row.getElementsByClassName("flag-cell")[0].innerHTML = '<img class="flag" src="flags/' + servers[key]["country"].toLowerCase() + '.svg" title="' + locText + '" />';
		row.getElementsByClassName("addr-cell")[0].textContent = key.replace("_", ":");
		
		if (offlineTime < g_server_data["unreachableTime"]/60) {
			row.getElementsByClassName("players-cell")[0].textContent = servers[key]["players"] + " / " + servers[key]["max_players"];
			row.getElementsByClassName("map-cell")[0].textContent = servers[key]["map"];
		} else {
			var tooltip = offlineTime + " minutes since the last server response";
			var offline = '<div class="unresponsive" title="' + tooltip + '">OFFLINE</div>';
			row.getElementsByClassName("players-cell")[0].innerHTML = offline
			row.getElementsByClassName("map-cell")[0].innerHTML = offline;
		}
		
		row.addEventListener("click", function() {
			var serverid = event.currentTarget.getAttribute("serverid");
			var expand_content = document.getElementsByClassName("server-content-row " + serverid)[0];
			
			if (expand_content.classList.contains("expanded")) {
				expand_content.classList.remove("expanded");
				event.currentTarget.classList.remove("expanded");
				save_settings();
			} else {
				if (document.getElementsByClassName("server-content-row expanded").length >= 50) {
					alert("50 graphs max. Close the other ones.");
				} else {
					document.getElementById("filter_collapsed").disabled = false;
					expand_server_row(serverid, true);
				}
			}
		});
		
		table_body.appendChild(row);
		
		var content = expand_content_template.cloneNode(true);
		content.setAttribute("class", "server-content-row " + key + " " + classodd);
		content.setAttribute("key", key);
		table_body.appendChild(content);
		
		addedRows++;
	}
	
	console.log("Table updated added " + addedRows + " rows");
	
	for (var i = 0; i < reload_graph_keys.length; i++) {
		expand_server_row(reload_graph_keys[i], true);
	}
	refetch_charts(1000);
	
	var loader = document.getElementsByClassName("site-loader")[0];
	loader.classList.remove("loader");
	
	var now = Math.round(new Date().getTime() / 1000);
	var timeLeft = g_server_data["rankFreq"] - (now - g_server_data["lastRankTime"]);
	console.log("Next rank update in " + Math.round(timeLeft/60) + " minutes");
	
	var game = document.getElementById("game_selector").value;
	let zan_pinfo_tip = "Player list reported by the server." +
	"\n\nThis table may include bots, non-steam players, or entirely fake data. The player count may also be fake."
	let steam_pinfo_tip = "Player list reported by the server." +
	"\n\nThis table may include bots, non-steam players, or entirely fake data. Leaving/joining players and map changes can temporarily desync this table with the Steam master server player count (top right number)." +
	"\n\nThe ranking system doesn't use this player count because server owners are actively faking it. The Steam master server player counter can't be faked without Steam account farms. I've only seen those used in Counter-Strike so far." +
	"\n\nIf you see a server with '0 / 32' players while this table is full, then it's likely a fake/proxy server."
	
	document.getElementsByClassName("player-header");
	
	document.querySelectorAll(".player-header").forEach(element => {
		element.title = game == "zan" ? zan_pinfo_tip : steam_pinfo_tip;
	});
	
	contentDiv.scrollTop = oldScrollPos;
}

function save_settings() {
	g_settings.show_offline = document.getElementById("filter_offline").checked ;
	g_settings.show_dead = document.getElementById("filter_dead").checked;
	g_settings.hide_unselected = document.getElementById("filter_collapsed").checked;
	g_settings.show_players = document.getElementById("show_players").checked;
	g_settings.game = document.getElementById("game_selector").value;
	g_settings.time_window = document.querySelector(".chart-time.active").textContent;
	g_settings.graph_mode = g_graphMode;
	
	if (!initial_game_load) {
		let game = document.getElementById("game_selector").value;
		g_settings.expanded[game] = [];
		document.querySelectorAll(".server-row.expanded").forEach(row => {
			g_settings.expanded[game].push(row.getAttribute("serverid"));
		}); 
	}
	
	localStorage.setItem("gstracker", JSON.stringify(g_settings));
}

function load_expansions() {
	let expansions = g_settings.expanded[g_settings.game];	
	let numExpanded = 0;
	
	if (expansions) {
		for (let x = 0; x < expansions.length; x++) {
			let id = expansions[x];
			var expand_row = document.querySelector(".server-row[serverid='" + id + "']");
			
			if (expand_row) {
				setTimeout(function() {
					expand_server_row(id, true, true);
				}, numExpanded * 500);
				numExpanded += 1;
				document.getElementById("filter_collapsed").disabled = false;
			}
		}
	}
	
	return numExpanded > 0;
}

function load_settings() {
	g_settings = JSON.parse(localStorage.getItem("gstracker")) || {
		game: "hl",
		show_offline: true,
		show_dead: false,
		show_players: true,
		hide_unselected: false,
		time_window: "14d",
		expanded: {},
	};
	
	document.getElementById("filter_offline").checked = g_settings.show_offline;
	document.getElementById("filter_dead").checked = g_settings.show_dead;
	document.getElementById("filter_collapsed").checked = g_settings.hide_unselected;
	document.getElementById("show_players").checked = g_settings.show_players;
	document.getElementById("game_selector").value = g_settings.game;
	set_graph_mode(g_settings.graph_mode);
	
	let timebuts = document.getElementsByClassName("chart-time");
	for (let i = 0; i < timebuts.length; i++) {
		if (timebuts[i].textContent == g_settings.time_window) {
			timebuts[i].classList.add("active");
			let minutes = parseInt(timebuts[i].getAttribute("minutes"));
			g_timeWindow = minutes*60;
			g_useAvgData = minutes > 60*24*30;
		} else {
			timebuts[i].classList.remove("active");
		}
	}
}

var initial_game_load = true;

function load_server_json() {
	console.log("Fetch tracker data for " + database_server);
	fetchJSONFile(database_server + "tracker.json", function(data) {
		//console.log("Tracker data: ", data);
		console.log("Tracker data loaded");
		g_server_data = data;
		g_data_cache = {};
		update_table();
		
		if (initial_game_load) {
			initial_game_load = false;
			load_expansions();
		}
	});
}

function load_server_list() {
	load_server_json();
	
	clearTimeout(refreshInterval);
	clearTimeout(jsonInterval);
	
	refreshInterval = setInterval(function () {
		if (auto_refresh) {
			if (!document.hidden) {
				load_server_json();
			} else {
				g_should_refresh_servers = true;
				console.log("Tab not active. Not fetching.");
			}
		}
	}, 1000*60);
	
	jsonInterval = setInterval(function () {
		if (!document.hidden && auto_refresh) {
			if (g_should_refresh_servers) {
				g_should_refresh_servers = false;
				load_server_json();
			}
		}
	}, 1000);
}

window.onresize = handle_resize;

function handle_resize(event) {	
	var controls = document.getElementsByClassName("fixed-controls")[0];
	var header = document.getElementsByClassName("header")[0];
	var content = document.getElementsByClassName("content-container")[0];
	
	content.style.height = "" + (window.innerHeight - (Math.ceil(controls.offsetHeight))) + "px";
	
	redraw_charts();
};

function refetch_charts(delay) {
	var graphs = document.getElementsByClassName("server-content-row expanded");
	let expanded_ids = new Set([]);
	
	for (var i = 0; i < graphs.length; i++) {
		let serverid = graphs[i].getAttribute("key");
		expanded_ids.add(serverid);
		
		setTimeout(function () {
			fetch_graph(serverid);
		}, delay*i);
	}
	
	// clear stale cache
	let eraseIds = [];
	for (const key in g_server_stats) {
		if (!expanded_ids.has(key)) {
			eraseIds.push(key);
		}
	}
	for (let x = 0; x < eraseIds.length; x++) {
		clear_cache(eraseIds[x]);
	}
}

function reload_charts() {
	var graphs = document.getElementsByClassName("server-content-row expanded");
	for (var i = 0; i < graphs.length; i++) {
		redraw_graph(graphs[i].getAttribute("key"));
	}
}

function redraw_charts() {
	var charts = document.getElementsByClassName("chart");
	for (var i = 0; i < charts.length; i++) {
		charts[i].setAttribute("width", "0px");
	}
	
	var graphs = document.getElementsByClassName("server-content-row expanded");
	for (var i = 0; i < graphs.length; i++) {
		renderGraph(graphs[i].getAttribute("key"));
	}
}

function change_time_window() {
	var timebuts = document.getElementsByClassName("chart-time");
	for (let i = 0; i < timebuts.length; i++) {
		timebuts[i].classList.remove("active");
	}
	event.currentTarget.classList.add("active");
	let minutes = parseInt(event.currentTarget.getAttribute("minutes"));
	g_timeWindow = minutes*60;
	g_zoom = null;
	
	let wasUsingAvg = g_useAvgData;
	g_useAvgData = minutes > 60*24*30;
	
	if (g_useAvgData != wasUsingAvg) {
		g_server_stats = {};
		refetch_charts(0);
	} else {
		reload_charts();
	}
	
	save_settings();
}

function change_graph_mode() {
	set_graph_mode(event.currentTarget.getAttribute("mode"));
	g_server_stats = {};
	refetch_charts(0);
	save_settings();
}

function set_graph_mode(mode) {
	g_graphMode = mode == "rank" ? "rank" : "players";
	let modebuts = document.getElementsByClassName("chart-mode");
	for (let i = 0; i < modebuts.length; i++) {
		modebuts[i].classList.toggle("active", modebuts[i].getAttribute("mode") == g_graphMode);
	}
}

function update_game_styles() {
	let game = document.getElementById("game_selector").value;
	
	if (game == "hl") {
		document.getElementById("game-title").textContent = "Half-Life";
		g_graphLineColor = "#d97400";
	} else if (game == "sc") {
		document.getElementById("game-title").textContent = "Sven Co-op";
		g_graphLineColor = "#0074d9";
	} else if (game == "rc") {
		document.getElementById("game-title").textContent = "Ricochet";
		g_graphLineColor = "#d90000";
	} else if (game == "cs") {
		document.getElementById("game-title").textContent = "Counter-Strike";
		g_graphLineColor = "#d9d900";
	} else if (game == "zan") {
		document.getElementById("game-title").textContent = "Zandronum";
		g_graphLineColor = "#d9d900";
	}
	
	var theader = document.getElementsByClassName("server-table-header")[0];
	theader.setAttribute("class", "server-table-header " + game);
	
	document.querySelectorAll(".server-row").forEach(row => {
		row.classList.remove("hl");
		row.classList.remove("sc");
		row.classList.remove("rc");
		row.classList.remove("zan");
		row.classList.add(game);
	});
}

function update_game() {
	initial_game_load = true;
	var game = document.getElementById("game_selector").value;
	
	update_game_styles();
	
	var loader = document.getElementsByClassName("site-loader")[0];
	loader.classList.add("loader");
	
	document.getElementById("filter_collapsed").checked = false;
	
	database_server = "https://w00tguy.no-ip.org/" + game + "tracker/";
	console.log("Using DB server: " + database_server);

	var table_body = document.getElementsByClassName("server-table-body")[0];
	table_body.textContent = "";
	load_server_list();
}

function toggle_players() {
	var showPlayers = document.getElementById("show_players").checked;
	
	var table = document.getElementsByClassName("server-table")[0];
	
	if (!showPlayers) {
		table.classList.add("no-players");
	} else {
		table.classList.remove("no-players");
	}
	
	redraw_charts();
}

document.addEventListener("DOMContentLoaded",function() {
	load_settings();
	update_game();
	handle_resize();
	
	var timeControls = document.getElementsByClassName("chart-time");
	for (var i = 0; i < timeControls.length; i++) {
		timeControls[i].addEventListener("click", change_time_window);
	}
	
	var modeControls = document.getElementsByClassName("chart-mode");
	for (var i = 0; i < modeControls.length; i++) {
		modeControls[i].addEventListener("click", change_graph_mode);
	}
	
	document.getElementById("filter_offline").onchange = function() {
		update_table();
		save_settings();
	};
	document.getElementById("filter_dead").onchange = function() {
		update_table();
		save_settings();
	};	
	document.getElementById("filter_collapsed").onchange = function() {
		update_table();
		save_settings();
	};
	document.getElementById("game_selector").onchange = function() {
		update_game();
		save_settings();
	};
	document.getElementById("show_players").onchange = function() {
		toggle_players();
		save_settings();
	};
	
	toggle_players();
	update_game_styles();
});