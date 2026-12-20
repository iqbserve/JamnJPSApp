
addFeature("cmdSampleShellCall")
    .setFunction(new LazyFunction("features/command.mjs", "getView",
        [
            "cmdSampleShellCallView",
            new CommandDef("Sample: [ js shell command ]", "runjs", "/sample/shell-call.mjs").setOption("args", true)
        ]
    ))
    .setSidebarItem({ topic: 'Server Commands', item: 'Sample: JS command' });

