import React from 'react';

import axios from 'axios';

import { Chart } from "react-google-charts";

export default class SmallChart extends React.Component {

  state = {
    chartData: [],
    change: 1,
  }

  componentDidMount() {
    const to = new Date();
    const from = new Date(to);
    from.setDate(from.getDate() - 5);
    axios.get(`/api/stocks/${encodeURIComponent(this.props.symbol)}/candles`, {
      params: {
        from: from.toISOString().slice(0, 10),
        to: to.toISOString().slice(0, 10),
      },
    })
      .then(res => {
        const { t: timestamps = [], c: values = [] } = res.data;
        if (!timestamps.length || !values.length) return;
        this.setState({ change: values[values.length-1]/values[0] });

        let chartData = [["Timestamp", "Price"]]
        timestamps.forEach(
          (element, index) =>  {
            const date = new Date(element*1000); // Unix time in ms
            const prettyDate = date.toDateString()
            if (values[index] != null) chartData.push([prettyDate,values[index]])
          }
          );
          this.setState({ chartData });
      })
      
  }

  render() {
    let color = 'blue';
    if(this.state.change >= 1.01) color = 'green';
    if(this.state.change <= 0.99) color = 'red';
    const options = {
      legend :'none',
      axisFontSize : 0,
      hAxis: {
        baselineColor: 'none',
        ticks: [],
        textPosition: 'none'
      },
      vAxis: {
        baselineColor: 'none',
        ticks: [],
        textPosition: 'none'
      },
      colors: [color]
    };

    const divStyle = {
      borderBottom: '1px solid black',
      verticalAlign: 'middle',
      paddingLeft: '2rem',
    };

    return (
        <tr>
          <td style={divStyle}>
            <h3>{this.props.symbol} {this.state.change}</h3>
          </td>
          <td style={divStyle}>        
            <Chart
              chartType="LineChart"
              data={this.state.chartData}
              width="100px"
              height="50px"
              legendToggle
              options={options}
              />
          </td>
        </tr>
        
    )
  }
}