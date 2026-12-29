(function () {
    function start() {
        document.querySelectorAll(".radio-content-data-holder:not([data-ac-initialized])").forEach((dataHolder) => {
            dataHolder.dataset.acInitialized = "true";
            const { itemCount, maxCount, randomName } = dataHolder.dataset;
            const container = document.getElementById(`ecp_${randomName}`);
            if (container && Number(itemCount) > Number(maxCount)) {
                container.style.height = "255px";
                container.style.overflowY = "auto";
            }
        });

        document.querySelectorAll(".radio-content-radio-input:not([data-ac-initialized])").forEach((radioInput) => {
            radioInput.dataset.acInitialized = "true";
            radioInput.addEventListener("change", (event) => {
                const target = event.target;
                const name = target.getAttribute("name");
                const id = target.getAttribute("otherid");

                UnoChoice.fakeSelectRadioButton(name, id);
            });
        });
    }
    // In the Build with Parameters dialog DOMContentLoaded has already fired (#1054).
    if (document.readyState === "loading") {
        window.addEventListener("DOMContentLoaded", start);
    } else {
        start();
    }
})();
