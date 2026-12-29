/**
 * The MIT License (MIT)
 *
 * Copyright (c) 2026 Ioannis Moutsatsos, Bruno P. Kinoshita
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */

// #1054: in Jenkins' Build with Parameters dialog the form is inserted after DOMContentLoaded and its
// scripts run async, in any order. These tests run the adjunct before UnoChoice.js, and UnoChoice.js
// before jQuery, and check that the parameter still gets its value from the server.

import {afterEach, describe, expect, test} from '@jest/globals';
import * as fs from 'fs';
import * as path from 'path';

// @ts-ignore
const jQuery = require('jquery');

const ADJUNCT = fs.readFileSync(path.resolve(__dirname,
    '../../main/resources/org/biouno/unochoice/DynamicReferenceParameter/dynamic-reference-parameter.js'), 'utf8');

const later = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function until(check: () => boolean, ms = 3000) {
    const end = Date.now() + ms;
    while (!check()) {
        if (Date.now() > end) {
            throw new Error('timed out');
        }
        await later(10);
    }
}

// Markup of DynamicReferenceParameter/index.jelly with the <st:bind> script Stapler renders.
function form(): string {
    return `<form name="parameters">
      <div name="parameter"><input type="hidden" name="name" value="BRANCH"/>
        <select name="value"><option value="main">main</option><option value="dev">dev</option></select></div>
      <div id="p1-spinner"></div>
      <div name="parameter" id="p1"><input type="hidden" name="name" value="PREVIEW"/>
        <div id="formattedHtml_1234"></div></div>
      <span class="dynamic-reference-parameter-data-holder" data-proxy-name="proxy_1"
            data-referenced-parameters="BRANCH" data-param-name="p1" data-name="PREVIEW"></span>
      <script src="/$stapler/bound/script/$stapler/bound/abc?var=proxy_1&amp;methods=getChoicesAsStringForUI,getChoicesForUI"></script>
      <button type="submit">Build</button>
    </form>`;
}

let calls: string[] = [];

function serve() {
    (global as any).fetch = (url: string, init: any) => {
        calls.push(url);
        if (url.indexOf('/$stapler/bound/script/') === 0) {
            return Promise.resolve({ok: true, status: 200, text: () => Promise.resolve(
                "proxy_1 = makeStaplerProxy('/$stapler/bound/abc','the-crumb',['getChoicesAsStringForUI','getChoicesForUI']);")});
        }
        expect(url).toBe('/$stapler/bound/abc/getChoicesAsStringForUI');
        expect(init.headers.Crumb).toBe('the-crumb');
        const branch = String(JSON.parse(init.body)[0]).replace('BRANCH=', '');
        return Promise.resolve({ok: true, status: 200, headers: new Map([['content-type', 'application/json']]),
            json: () => Promise.resolve(`<b>branch=${branch}</b>`)});
    };
}

function loadUnoChoice() {
    jest.isolateModules(() => {
        require('../../main/js/UnoChoice.es6');
    });
}

afterEach(() => {
    document.body.innerHTML = '';
    delete (window as any).UnoChoice;
    delete (window as any).__unoChoiceOnReady;
    delete (window as any).proxy_1;
    delete (window as any).jQuery;
    delete (global as any).jQuery3;
    calls = [];
});

describe('Build with Parameters dialog (#1054)', () => {
    test('the adjunct runs before UnoChoice.js, which runs before jQuery', async () => {
        (global as any).Behaviour = {applySubtree: () => {}};
        serve();
        // the dialog has inserted the form: DOMContentLoaded is long gone
        document.body.innerHTML = form();
        window.eval(ADJUNCT);
        loadUnoChoice();
        expect((window as any).UnoChoice).toBeUndefined();
        // jquery.min.js arrives last; init-constant.js failed, so only window.jQuery exists
        (window as any).jQuery = jQuery;
        await until(() => document.getElementById('formattedHtml_1234')!.textContent === 'branch=main');

        const select = document.querySelector('select') as HTMLSelectElement;
        select.value = 'dev';
        select.dispatchEvent(new Event('change'));
        await until(() => document.getElementById('formattedHtml_1234')!.textContent === 'branch=dev');
        expect(calls[0]).toContain('/$stapler/bound/script/');
    });

    test('running the adjunct and UnoChoice.js again does not start the parameter twice', async () => {
        (global as any).Behaviour = {applySubtree: () => {}};
        (global as any).jQuery3 = jQuery;
        serve();
        document.body.innerHTML = form();
        loadUnoChoice();
        window.eval(ADJUNCT);
        await until(() => document.getElementById('formattedHtml_1234')!.textContent === 'branch=main');
        const instance = (window as any).UnoChoice;
        loadUnoChoice();
        window.eval(ADJUNCT);
        await later(100);
        expect((window as any).UnoChoice).toBe(instance);
        expect(instance.cascadeParameters.length).toBe(1);
        expect(calls.filter(url => url.endsWith('getChoicesAsStringForUI')).length).toBe(1);
    });

    test('reads inline and null bindings', () => {
        (global as any).jQuery3 = jQuery;
        loadUnoChoice();
        const UnoChoice = (window as any).UnoChoice;
        expect(UnoChoice.parseBindScript('p = makeStaplerProxy("/a/b","c\\"d",["m1", "m2"]);'))
            .toEqual({url: '/a/b', crumb: 'c"d', methods: ['m1', 'm2']});
        expect(UnoChoice.parseBindScript('p = null;')).toBeNull();
        expect(UnoChoice.parseBindScript('something else')).toBeUndefined();
    });
});
