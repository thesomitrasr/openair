/* Lets TheOpenAir's assistant use this page on your own computer. On any other address this file does nothing. */
(function () {
	if (!/^(127\.0\.0\.1|localhost|\[::1\])$/.test(location.hostname)) return;
	var s = document.createElement("script");
	s.src = "http://127.0.0.1:8770/openair-app.js";
	s.onload = function () {
		var headers = { "Content-Type": "application/json", "X-OpenAir": "1" };
		fetch("/api/openair/tools", { headers: headers })
			.then(function (r) {
				return r.ok ? r.json() : { tools: [] };
			})
			.then(function (list) {
				var tools = {};
				list.tools.forEach(function (t) {
					tools[t.name] = function (args) {
						return fetch("/api/openair/tools", {
							method: "POST",
							headers: headers,
							body: JSON.stringify({ name: t.name, arguments: args || {} }),
						})
							.then(function (r) {
								return r.json();
							})
							.then(function (out) {
								var text = (out.content || [])
									.map(function (c) {
										return c.text;
									})
									.join("\n");
								if (out.isError || out.error) throw new Error(text || out.error);
								return text;
							});
					};
				});
				window.OpenAir.connect("server", tools);
			});
	};
	s.onerror = function () {
		s.remove();
	};
	document.body.appendChild(s);
})();
