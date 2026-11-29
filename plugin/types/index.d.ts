export type Task = {
	id: string;
	title: string;
	implementer: string;
	status: string;
};

declare module "claude-code" {
	interface PluginState {
		cg: { tasks: Shaped<Task[]> };
	}
}
