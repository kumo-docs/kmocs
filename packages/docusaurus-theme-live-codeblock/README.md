# `@kumodocs/theme-live-codeblock`

You can create live code editors with a code block `live` meta string.

Install

```bash
npm i @kumodocs/theme-live-codeblock # or yarn add @kumodocs/theme-live-codeblock
```

Modify your `docusaurus.config.js`

```diff
module.exports = {
  ...
+ themes: ['@kumodocs/theme-live-codeblock'],
  presets: ['@kumodocs/preset-classic']
  ...
}
```

Example:

    ```jsx live
    function Clock(props) {
      const [date, setDate] = useState(new Date());
      useEffect(() => {
        var timerID = setInterval(() => tick(), 1000);

        return function cleanup() {
          clearInterval(timerID);
        };
      });

      function tick() {
        setDate(new Date());
      }

      return (
        <div>
          <h2>It is {date.toLocaleTimeString()}.</h2>
        </div>
      );
    }
    ```
