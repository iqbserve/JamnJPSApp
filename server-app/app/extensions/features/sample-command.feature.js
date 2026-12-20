
addFeature("cmdSampleExtension")
    .setFunction(new LazyFunction("features/command.mjs", "getView",
        [
            "cmdSampleExtensionView",
            new CommandDef("Sample: [ java extension command ]", "runext", "sample-command").setOption("args", true)
        ]
    ))
    .setSidebarItem({ topic: 'Server Commands', item: 'Sample: Java command' });
