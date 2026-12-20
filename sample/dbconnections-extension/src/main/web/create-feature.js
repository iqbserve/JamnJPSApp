
addFeature('toolsDBConnections', new LazyFunction('features/db-connections.mjs', 'getView'))
    .setSidebarItem({ topic: 'Tools', item: 'DB Connections' });