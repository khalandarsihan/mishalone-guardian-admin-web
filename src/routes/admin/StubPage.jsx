export default function StubPage({ title }) {
	return (
		<div className="stub-card">
			<span className="badge">COMING SOON</span>
			<h2>{title}</h2>
			<p>
				This section isn't wired up yet — Step 2 focused on Overview and Students, the screens a warden uses
				day to day. {title} will connect to its own backend data in a later step.
			</p>
		</div>
	);
}
