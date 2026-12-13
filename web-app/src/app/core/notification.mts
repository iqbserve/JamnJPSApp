/* Authored by iqbserve.de */

import { Class } from "types/commons";

export type NotificationListener<T extends Notification = Notification> = (msg: T) => void;


class ListenerCartridge<T extends Notification> {

    types: Class<T> | Class<T>[];
    cb: NotificationListener<T>;

    constructor(types: Class<T> | Class<T>[], cb: NotificationListener<T>) {
        this.types = types;
        this.cb = cb;
    }

    isConsumerFor(msg: Notification): boolean {
        const types = Array.isArray(this.types) ? this.types : [this.types];
        return types.some(type => msg instanceof type);
    }

    notify(msg: Notification) {
        if (this.isConsumerFor(msg)) {
            this.cb(msg as T);
        }
    }
}


export class NotificationHandler {

    readonly #listeners = new Set<ListenerCartridge<any>>();

    subscribe<T extends Notification>( types: Class<T> | Class<T>[], cb: NotificationListener<T>) {
        const cart = new ListenerCartridge<T>(types, cb);
        this.#listeners.add(cart);
        return () => this.unsubscribe(cb);
    }

    unsubscribe<T extends Notification>(cb: NotificationListener<T>) {
        const cart = [...this.#listeners].find(item => item.cb === cb);
        if (cart) {
            this.#listeners.delete(cart);
        }
    }

    publish(msg: Notification) {
        this.#listeners.forEach(cart => cart.notify(msg));
    }
}


/**
 */
export class Notification {
    value: unknown;

    constructor(value: unknown) {
        this.value = value;
    }
}
